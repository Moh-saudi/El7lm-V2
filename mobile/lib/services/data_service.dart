import 'dart:convert';
import 'dart:math' as math;
import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/app_config.dart';
import '../models/account_type.dart';
import '../models/app_notification.dart';
import '../models/chat_message.dart';
import '../models/chat_contact.dart';
import '../models/conversation.dart';
import '../models/opportunity.dart';
import '../models/player.dart';
import '../models/user_profile.dart';
import 'api_client.dart';
import 'auth_service.dart';
import 'contact_validator.dart';
import 'currency_service.dart';
import 'in_app_notification_service.dart';
import '../screens/profile/player_profile_data.dart';

class DataService {
  DataService(this._api, this._auth);

  final ApiClient _api;
  final AuthService _auth;
  final ValueNotifier<UserProfile?> profileNotifier = ValueNotifier<UserProfile?>(null);
  Future<List<AppNotification>>? _notificationsInFlight;
  Future<List<Player>>? _playersInFlight;
  Future<List<Opportunity>>? _opportunitiesInFlight;
  final Map<AccountType, Future<UserProfile>> _profilesInFlight = {};

  ApiClient get apiClient => _api;
  AuthService get authService => _auth;

  Future<List<AppNotification>> fetchNotifications() {
    final existing = _notificationsInFlight;
    if (existing != null) return existing;
    late final Future<List<AppNotification>> pending;
    pending = _fetchNotifications().whenComplete(() {
      if (identical(_notificationsInFlight, pending)) {
        _notificationsInFlight = null;
      }
    });
    _notificationsInFlight = pending;
    return pending;
  }

  static const _seenBroadcastsKey = 'seen_broadcast_notifications';
  static const _readNotificationsKey = 'read_user_notifications_ids';
  final Set<String> _locallyReadNotificationIds = <String>{};
  static const _deletedNotificationsKey = 'deleted_user_notifications_ids';
  final Set<String> _locallyDeletedNotificationIds = <String>{};

  Future<Set<String>> _getLocallyDeletedNotificationIds() async {
    if (_locallyDeletedNotificationIds.isNotEmpty) {
      return _locallyDeletedNotificationIds;
    }
    try {
      final raw = await const FlutterSecureStorage()
          .read(key: _deletedNotificationsKey);
      if (raw != null && raw.isNotEmpty) {
        final list = jsonDecode(raw) as List;
        _locallyDeletedNotificationIds.addAll(list.map((e) => '$e'));
      }
    } catch (_) {}
    return _locallyDeletedNotificationIds;
  }

  Future<void> _persistLocallyDeletedNotificationIds(Iterable<String> ids) async {
    _locallyDeletedNotificationIds.addAll(ids);
    try {
      await const FlutterSecureStorage().write(
        key: _deletedNotificationsKey,
        value: jsonEncode(_locallyDeletedNotificationIds.toList()),
      );
    } catch (_) {}
  }

  Future<Set<String>> _getLocallyReadNotificationIds() async {
    if (_locallyReadNotificationIds.isNotEmpty) {
      return _locallyReadNotificationIds;
    }
    try {
      final raw =
          await const FlutterSecureStorage().read(key: _readNotificationsKey);
      if (raw != null && raw.isNotEmpty) {
        final list = jsonDecode(raw) as List;
        _locallyReadNotificationIds.addAll(list.map((e) => '$e'));
      }
    } catch (_) {}
    return _locallyReadNotificationIds;
  }

  Future<void> _persistLocallyReadNotificationIds(Iterable<String> ids) async {
    _locallyReadNotificationIds.addAll(ids);
    try {
      await const FlutterSecureStorage().write(
        key: _readNotificationsKey,
        value: jsonEncode(_locallyReadNotificationIds.toList()),
      );
    } catch (_) {}
  }

  Future<Set<String>> _getSeenBroadcastIds() async {
    try {
      final raw =
          await const FlutterSecureStorage().read(key: _seenBroadcastsKey);
      if (raw == null || raw.isEmpty) return {};
      return Set<String>.from(jsonDecode(raw) as List);
    } catch (_) {
      return {};
    }
  }

  Future<void> _markBroadcastSeen(String broadcastId) async {
    try {
      final seen = await _getSeenBroadcastIds();
      seen.add(broadcastId);
      await const FlutterSecureStorage().write(
        key: _seenBroadcastsKey,
        value: jsonEncode(seen.toList()),
      );
    } catch (_) {}
  }

  Future<List<String>> _resolveUserIds() async {
    final authId = _auth.authUserId;
    final legacyId = await _auth.legacyUserId();
    final ids = <String>{};
    if (authId != null && authId.isNotEmpty) ids.add(authId);
    if (legacyId != null && legacyId.isNotEmpty) ids.add(legacyId);

    // If legacy ID is not yet cached, ensure the profile is fetched to discover it
    var cached = profileNotifier.value;
    if (cached == null ||
        cached.userId == 'guest' ||
        cached.userId == 'guest_player') {
      try {
        final accountType =
            await _auth.savedAccountType() ?? AccountType.player;
        cached = await fetchProfile(accountType);
      } catch (_) {}
    }

    if (cached != null &&
        cached.userId.isNotEmpty &&
        cached.userId != 'guest' &&
        cached.userId != 'guest_player') {
      ids.add(cached.userId);
      final pid = '${cached.values['id'] ?? ''}'.trim();
      if (pid.isNotEmpty) ids.add(pid);
      final puid = '${cached.values['uid'] ?? ''}'.trim();
      if (puid.isNotEmpty) ids.add(puid);
    }

    final foundOther = ids.firstWhere((id) => id != authId, orElse: () => '');
    if (foundOther.isNotEmpty && (legacyId == null || legacyId.isEmpty)) {
      await _auth.saveLegacyUserId(foundOther);
    }

    debugPrint('[DataService] Resolved user IDs for notifications: $ids');
    return ids.where((id) => id.isNotEmpty).toList();
  }

  Future<List<AppNotification>> _fetchNotifications() async {
    _requireSupabase();
    final client = Supabase.instance.client;

    // Refresh expired session if needed
    final session = client.auth.currentSession;
    if (session != null && session.isExpired) {
      try {
        debugPrint('[DataService] Expired Supabase session detected. Refreshing token...');
        await client.auth.refreshSession();
        debugPrint('[DataService] Session refreshed successfully!');
      } catch (refreshErr) {
        debugPrint('[DataService] Session refresh error: $refreshErr');
      }
    }

    final ids = await _resolveUserIds();
    final result = <AppNotification>[];

    // 1. Fetch targeted user notifications (matches auth UUID and legacy/database IDs)
    if (ids.isNotEmpty) {
      try {
        final rows = await client
            .from('notifications')
            .select('id, title, message, body, type, isRead, read, createdAt, sentAt, actionUrl, link, priority')
            .inFilter('userId', ids)
            .order('createdAt', ascending: false, nullsFirst: false)
            .limit(50);
        final locallyRead = await _getLocallyReadNotificationIds();
        debugPrint('[DataService] Fetched ${rows.length} notifications from database for IDs: $ids');
        result.addAll(
          rows.map((row) {
            final rowMap = Map<String, dynamic>.from(row);
            final id = '${rowMap['id'] ?? ''}';
            final isRead = rowMap['isRead'] == true ||
                rowMap['read'] == true ||
                locallyRead.contains(id);
            return AppNotification(
              id: id,
              title: '${rowMap['title'] ?? rowMap['type'] ?? ''}',
              message: '${rowMap['message'] ?? rowMap['body'] ?? ''}',
              isRead: isRead,
              createdAt: DateTime.tryParse(
                '${rowMap['createdAt'] ?? rowMap['sentAt'] ?? ''}',
              ),
              sourceTable: 'notifications',
              type: rowMap['type']?.toString(),
              actionUrl: rowMap['actionUrl']?.toString() ?? rowMap['link']?.toString(),
              priority: rowMap['priority']?.toString(),
            );
          }),
        );
      } catch (e) {
        debugPrint('[DataService] Error querying notifications: $e');
      }
    }

    // 2. Fetch public broadcasts (opportunities and platform-wide updates)
    try {
      final bRows = await client
          .from('broadcasts')
          .select()
          .order('createdAt', ascending: false, nullsFirst: false)
          .limit(20);
      final seenBroadcasts = await _getSeenBroadcastIds();
      for (final row in bRows) {
        final bMap = Map<String, dynamic>.from(row);
        final bId = 'bc_${bMap['id']}';
        final isRead = seenBroadcasts.contains(bId);
        final bTitle =
            '${bMap['title'] ?? bMap['opportunityTitle'] ?? 'فرصة جديدة 🎯'}';
        final bMsg =
            '${bMap['message'] ?? (bMap['opportunityTitle'] != null ? '${bMap['organizerName'] ?? ''}: ${bMap['opportunityTitle']}' : '')}';
        if (bTitle.isNotEmpty || bMsg.isNotEmpty) {
          result.add(
            AppNotification(
              id: bId,
              title: bTitle,
              message: bMsg,
              isRead: isRead,
              createdAt: DateTime.tryParse('${bMap['createdAt'] ?? ''}'),
              sourceTable: 'broadcasts',
              type: '${bMap['eventType'] ?? bMap['opportunityType'] ?? 'broadcast'}',
              actionUrl: bMap['actionUrl']?.toString() ?? bMap['link']?.toString(),
              priority: bMap['priority']?.toString(),
            ),
          );
        }
      }
    } catch (_) {}

    // 3. Dynamic Profile Completion Reminder
    UserProfile? currentProfile = profileNotifier.value;
    if (currentProfile == null) {
      try {
        final accountType = await _auth.savedAccountType();
        if (accountType == AccountType.player) {
          currentProfile = await fetchProfile(AccountType.player);
        }
      } catch (_) {}
    }

    if (currentProfile != null &&
        currentProfile.accountType == AccountType.player.value) {
      final currentPercent =
          computePlayerProfileCompletion(currentProfile.values);
      if (currentPercent < 100) {
        final profileReminder = await InAppNotificationService()
            .getProfileCompletionNotification(currentPercent: currentPercent);
        if (profileReminder != null) {
          result.add(profileReminder);
        } else {
          final newReminder = await InAppNotificationService()
              .updateOrSyncProfileReminder(
            completionPercent: currentPercent,
            title: 'أكمل ملف موهبتك ⚽',
            message:
                'اكتمل ملفك بنسبة $currentPercent%. أضف البيانات الناقصة لزيادة فرص ظهورك للكشافين.',
          );
          if (newReminder != null) result.add(newReminder);
        }
      } else {
        await InAppNotificationService().clearProfileCompletionNotification();
      }
    }

    // 4. Exclude locally deleted notifications
    final locallyDeleted = await _getLocallyDeletedNotificationIds();
    result.removeWhere((item) => locallyDeleted.contains(item.id));

    // 5. Intelligent Deduplication (prevent displaying duplicate cards if notification was delivered via multiple channels/IDs)
    final seenSignatures = <String>{};
    final uniqueResult = <AppNotification>[];
    for (final item in result) {
      final titleNorm = item.title.trim().replaceAll(RegExp(r'\s+'), ' ');
      final msgNorm = item.message.trim().replaceAll(RegExp(r'\s+'), ' ');
      // 5-minute time window bucket
      final timeBucket = item.createdAt != null
          ? item.createdAt!.millisecondsSinceEpoch ~/ (5 * 60 * 1000)
          : 0;
      final signature = '${titleNorm}_${msgNorm}_$timeBucket';
      if (!seenSignatures.contains(signature)) {
        seenSignatures.add(signature);
        uniqueResult.add(item);
      }
    }

    // 6. Sort everything descending by createdAt
    uniqueResult.sort((a, b) {
      final left = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final right = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return right.compareTo(left);
    });
    return uniqueResult;
  }

  Future<int> fetchUnreadNotificationsCount() async {
    if (!AppConfig.hasSupabaseConfiguration) return 0;
    try {
      final notifs = await fetchNotifications();
      final locallyRead = await _getLocallyReadNotificationIds();
      final locallyDeleted = await _getLocallyDeletedNotificationIds();
      return notifs
          .where((n) =>
              !n.isRead &&
              !locallyRead.contains(n.id) &&
              !locallyDeleted.contains(n.id))
          .length;
    } catch (_) {
      return 0;
    }
  }

  Future<void> deleteNotification(AppNotification notification) async {
    await _persistLocallyDeletedNotificationIds([notification.id]);
    _notificationsInFlight = null;

    if (notification.sourceTable ==
        InAppNotificationService.profileReminderSource) {
      await InAppNotificationService().clearProfileCompletionNotification();
      return;
    }

    try {
      _requireSupabase();
      await Supabase.instance.client
          .from('notifications')
          .delete()
          .eq('id', notification.id);
    } catch (_) {}
  }

  Future<void> clearAllNotifications({bool onlyRead = false}) async {
    final notifications = await fetchNotifications();
    final targets = onlyRead
        ? notifications.where((item) => item.isRead).toList()
        : notifications;
    if (targets.isEmpty) return;

    final targetIds = targets.map((i) => i.id).toList();
    await _persistLocallyDeletedNotificationIds(targetIds);
    _notificationsInFlight = null;

    final dbIds = <String>[];
    for (final item in targets) {
      if (item.sourceTable == InAppNotificationService.profileReminderSource) {
        await InAppNotificationService().clearProfileCompletionNotification();
      } else if (item.sourceTable != 'broadcasts') {
        dbIds.add(item.id);
      }
    }

    if (dbIds.isNotEmpty) {
      try {
        _requireSupabase();
        await Supabase.instance.client
            .from('notifications')
            .delete()
            .inFilter('id', dbIds);
      } catch (_) {}
    }
  }

  Future<void> markNotificationRead(AppNotification notification) async {
    await _persistLocallyReadNotificationIds([notification.id]);
    _notificationsInFlight = null;

    if (notification.sourceTable ==
        InAppNotificationService.profileReminderSource) {
      await InAppNotificationService().markProfileCompletionNotificationRead();
      return;
    }
    if (notification.sourceTable == 'broadcasts') {
      await _markBroadcastSeen(notification.id);
      return;
    }

    try {
      _requireSupabase();
      await Supabase.instance.client
          .from('notifications')
          .update({
            'isRead': true,
            'read': true,
          })
          .eq('id', notification.id);
    } catch (_) {
      // Safe fallback if client role does not have direct table UPDATE permission
    }
  }

  Future<void> markAllNotificationsRead() async {
    final notifications = await fetchNotifications();
    final unread = notifications.where((item) => !item.isRead).toList();
    if (unread.isEmpty) return;

    final unreadIds = unread.map((i) => i.id).toList();
    await _persistLocallyReadNotificationIds(unreadIds);
    _notificationsInFlight = null;

    final ids = <String>[];
    bool hasProfileReminder = false;

    for (final item in unread) {
      if (item.sourceTable == InAppNotificationService.profileReminderSource) {
        hasProfileReminder = true;
      } else if (item.sourceTable == 'broadcasts') {
        await _markBroadcastSeen(item.id);
      } else {
        ids.add(item.id);
      }
    }

    if (hasProfileReminder) {
      await InAppNotificationService().markProfileCompletionNotificationRead();
    }

    if (ids.isNotEmpty) {
      try {
        _requireSupabase();
        await Supabase.instance.client
            .from('notifications')
            .update({'isRead': true, 'read': true})
            .inFilter('id', ids);
      } catch (_) {
        // Safe fallback if client role does not have direct table UPDATE permission
      }
    }
  }

  Future<List<Player>> fetchPlayers({
    int page = 1,
    int limit = 30,
    String? search,
    String? position,
    String? city,
    String? country,
    bool? hasVideos,
  }) {
    if (page == 1 &&
        search == null &&
        position == null &&
        city == null &&
        country == null &&
        hasVideos == null) {
      final existing = _playersInFlight;
      if (existing != null) return existing;
      late final Future<List<Player>> pending;
      pending = _fetchPlayers(
        page: page,
        limit: limit,
        search: search,
        position: position,
        city: city,
        country: country,
        hasVideos: hasVideos,
      ).whenComplete(() {
        if (identical(_playersInFlight, pending)) _playersInFlight = null;
      });
      _playersInFlight = pending;
      return pending;
    }
    return _fetchPlayers(
      page: page,
      limit: limit,
      search: search,
      position: position,
      city: city,
      country: country,
      hasVideos: hasVideos,
    );
  }

  Future<List<Player>> fetchCinemaPlayers({
    int page = 1,
    int limit = 200,
    String? position,
    String? country,
  }) async {
    // 1. Try dedicated /api/players/videos endpoint first
    try {
      final query = <String, String>{
        'limit': '$limit',
        'offset': '${(page - 1) * limit}',
        '_t': '${DateTime.now().millisecondsSinceEpoch}',
      };
      if (position != null && position.isNotEmpty) query['position'] = position;
      if (country != null && country.isNotEmpty) query['country'] = country;

      final response = await _api.get('/api/players/videos', query: query);
      final data = response['data'];
      if (data is List && data.isNotEmpty) {
        final players = data
            .whereType<Map>()
            .map((row) => Player.fromJson(Map<String, dynamic>.from(row)))
            .where((p) => p.hasVideos)
            .toList();
        if (players.isNotEmpty) return players;
      }
    } catch (e) {
      debugPrint('[DataService] /api/players/videos error: $e');
    }

    // 2. Fallback to /api/players?hasVideos=true
    try {
      final query = <String, String>{
        'limit': '$limit',
        'page': '$page',
        'hasVideos': 'true',
      };
      if (position != null && position.isNotEmpty) query['position'] = position;
      if (country != null && country.isNotEmpty) query['country'] = country;

      final response = await _api.get('/api/players', query: query);
      final data = response['data'];
      if (data is List && data.isNotEmpty) {
        final players = data
            .whereType<Map>()
            .map((row) => Player.fromJson(Map<String, dynamic>.from(row)))
            .where((p) => p.hasVideos)
            .toList();
        if (players.isNotEmpty) return players;
      }
    } catch (e) {
      debugPrint('[DataService] /api/players?hasVideos=true error: $e');
    }

    // 3. Direct Supabase fallback if authenticated
    if (AppConfig.hasSupabaseConfiguration && _auth.hasSession) {
      try {
        final client = Supabase.instance.client;
        final from = (page - 1) * limit;
        final to = from + limit - 1;
        const publicPlayerCols =
            'id, uid, full_name, name, primary_position, secondary_position, position, birth_date, nationality, country, city, height, weight, preferred_foot, profile_image, profile_image_url, image, current_club, brief, isDeleted, isActive, created_at, updated_at, videos';
        var playerQuery = client
            .from('players')
            .select(publicPlayerCols)
            .not('videos', 'is', null)
            .neq('videos', '[]');
        if (position != null && position.isNotEmpty) {
          playerQuery = playerQuery.ilike('position', '%$position%');
        }
        if (country != null && country.isNotEmpty) {
          playerQuery = playerQuery.ilike('country', '%$country%');
        }
        final rows = await playerQuery
            .order('updated_at', ascending: false)
            .range(from, to);
        return rows
            .map((r) => Player.fromJson(Map<String, dynamic>.from(r)))
            .where((p) => p.hasVideos)
            .toList();
      } catch (e) {
        debugPrint('[DataService] supabase cinema fallback error: $e');
      }
    }

    return const [];
  }

  Future<List<Player>> _fetchPlayers({
    int page = 1,
    int limit = 30,
    String? search,
    String? position,
    String? city,
    String? country,
    bool? hasVideos,
  }) async {
    // 1. Try canonical /api/players endpoint first
    try {
      final query = <String, String>{
        'limit': '$limit',
        'page': '$page',
      };
      if (search != null && search.isNotEmpty) query['search'] = search;
      if (position != null && position.isNotEmpty) query['position'] = position;
      if (city != null && city.isNotEmpty) query['city'] = city;
      if (country != null && country.isNotEmpty) query['country'] = country;
      if (hasVideos != null) query['hasVideos'] = '$hasVideos';

      final response = await _api.get('/api/players', query: query);
      final data = response['data'];
      if (data is List && data.isNotEmpty) {
        return data
            .whereType<Map>()
            .map((row) => Player.fromJson(Map<String, dynamic>.from(row)))
            .toList();
      }
    } catch (e) {
      debugPrint('[DataService] /api/players error: $e');
    }

    if (AppConfig.hasSupabaseConfiguration && _auth.hasSession) {
      try {
        final client = Supabase.instance.client;
        final from = (page - 1) * limit;
        final to = from + limit - 1;
        const publicPlayerCols =
            'id, uid, full_name, name, primary_position, secondary_position, position, birth_date, nationality, country, city, height, weight, preferred_foot, profile_image, profile_image_url, image, current_club, brief, isDeleted, isActive, created_at, updated_at, videos';
        var playerQuery = client
            .from('players')
            .select(publicPlayerCols)
            .or('isDeleted.is.null,isDeleted.eq.false');
        if (position != null && position.isNotEmpty) {
          playerQuery = playerQuery.ilike('position', '%$position%');
        }
        if (city != null && city.isNotEmpty) {
          playerQuery = playerQuery.ilike('city', '%$city%');
        }
        if (country != null && country.isNotEmpty) {
          playerQuery = playerQuery.ilike('country', '%$country%');
        }
        if (search != null && search.isNotEmpty) {
          playerQuery = playerQuery.ilike('full_name', '%$search%');
        }
        final playerRows = await playerQuery
            .order('updated_at', ascending: false)
            .order('id', ascending: false)
            .range(from, to);
        List<Map<String, dynamic>> userRows = const [];
        try {
          final rows = await client
              .from('users')
              .select()
              .eq('accountType', 'player')
              .range(from, to);
          userRows = rows.map(Map<String, dynamic>.from).toList();
        } catch (_) {
          // Player records alone still contain the complete sports profile.
        }
        final merged = <String, Map<String, dynamic>>{};

        for (final row in userRows) {
          final data = row;
          final id = '${data['id'] ?? data['uid'] ?? ''}';
          if (id.isNotEmpty && !_isDeleted(data)) merged[id] = data;
        }
        for (final row in playerRows) {
          final data = Map<String, dynamic>.from(row);
          final id = '${data['id'] ?? data['uid'] ?? ''}';
          if (id.isEmpty || _isDeleted(data)) continue;
          merged[id] = _mergeMissing(data, merged[id]);
        }
        if (merged.isNotEmpty) {
          return Future.wait(
            merged.values.map((data) async {
              await _resolvePlayerMedia(client, data);
              return Player.fromJson(data);
            }),
          );
        }
      } catch (e) {
        debugPrint('[DataService] supabase players error: $e');
        // The public API remains a safe fallback if RLS limits full-table reads.
      }
    }

    try {
      final response = await _api.get('/api/players/videos');
      final data = response['data'];
      if (data is! List) return const [];
      return data
          .whereType<Map>()
          .map((row) => Player.fromJson(Map<String, dynamic>.from(row)))
          .toList();
    } catch (e) {
      debugPrint('[DataService] /api/players/videos error: $e');
      return const [];
    }
  }

  Future<Player> fetchPlayerById(String playerId) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    Map<String, dynamic>? player;
    Map<String, dynamic>? user;

    // Parallel lookup across players and users by id/uid
    final playerFuture = client
        .from('players')
        .select()
        .or('id.eq.$playerId,uid.eq.$playerId')
        .limit(1)
        .maybeSingle();

    final userFuture = client
        .from('users')
        .select()
        .or('id.eq.$playerId,uid.eq.$playerId')
        .limit(1)
        .maybeSingle()
        .catchError((_) => null);

    final results = await Future.wait([playerFuture, userFuture]);
    player = results[0];
    user = results[1];

    final data = _mergeMissing(player ?? const {}, user);
    if (data.isEmpty) {
      throw const ApiException(
        'Player profile was not found.',
        translationKey: 'playerNotFound',
      );
    }
    await _enrichPlayerOrganization(client, data);
    await _resolvePlayerMedia(client, data);
    return Player.fromJson(data);
  }

  Future<void> sendPlayerMessage(Player player, String message) async {
    _requireSupabase();
    if (_auth.authUserId == null || _auth.authUserId!.isEmpty) {
      throw const ApiException(
        'Could not identify the account.',
        translationKey: 'accountUnavailable',
      );
    }
    final body = message.trim();
    if (body.isEmpty) return;
    final response = await Supabase.instance.client.functions.invoke(
      'send-player-message',
      body: {'playerId': player.id, 'message': body},
    );
    if (response.status < 200 || response.status >= 300) {
      throw const ApiException(
        'The message could not be sent.',
        translationKey: 'messageSendFailed',
      );
    }
  }

  Future<Set<String>> fetchFavoritePlayerIds() async {
    _requireSupabase();
    final ownerId = _auth.authUserId;
    if (ownerId == null || ownerId.isEmpty) return const <String>{};
    try {
      final rows = await Supabase.instance.client
          .from('player_favorites')
          .select('player_id')
          .eq('owner_id', ownerId)
          .order('created_at', ascending: false);
      return rows
          .map((row) => '${row['player_id'] ?? ''}'.trim())
          .where((id) => id.isNotEmpty)
          .toSet();
    } catch (_) {
      return const <String>{};
    }
  }

  Future<void> setPlayerFavorite(String playerId, bool favorite) async {
    _requireSupabase();
    final ownerId = _auth.authUserId;
    if (ownerId == null || ownerId.isEmpty) {
      throw const ApiException(
        'Could not identify the account.',
        translationKey: 'accountUnavailable',
      );
    }
    final table = Supabase.instance.client.from('player_favorites');
    if (favorite) {
      await table.insert({'owner_id': ownerId, 'player_id': playerId});
    } else {
      await table.delete().eq('owner_id', ownerId).eq('player_id', playerId);
    }
  }

  Future<List<Opportunity>> fetchOpportunities() {
    final existing = _opportunitiesInFlight;
    if (existing != null) return existing;
    late final Future<List<Opportunity>> pending;
    pending = _fetchOpportunities().whenComplete(() {
      if (identical(_opportunitiesInFlight, pending)) {
        _opportunitiesInFlight = null;
      }
    });
    _opportunitiesInFlight = pending;
    return pending;
  }

  Future<List<Opportunity>> _fetchOpportunities() async {
    final response = await _api.get(
      '/api/opportunities',
      query: const {'explore': 'true'},
    );
    final data = response['data'];
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((row) => Opportunity.fromJson(Map<String, dynamic>.from(row)))
        .toList();
  }

  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  Future<void> applyForOpportunity(
    String opportunityId, {
    String? notes,
    String? preferredPosition,
  }) async {
    try {
      await _api.post(
        '/api/opportunities/apply',
        body: {
          'opportunityId': opportunityId,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
          if (preferredPosition != null && preferredPosition.isNotEmpty)
            'preferredPosition': preferredPosition,
        },
        accessToken: _auth.accessToken,
      );
    } catch (_) {}

    final now = DateTime.now().toUtc().toIso8601String();
    final existingRaw = await _storage.read(key: 'applied_opportunities_list');
    List<dynamic> list = [];
    if (existingRaw != null && existingRaw.isNotEmpty) {
      try {
        list = jsonDecode(existingRaw) as List<dynamic>;
      } catch (_) {}
    }
    list.removeWhere((item) => item['opportunityId'] == opportunityId);
    list.insert(0, {
      'opportunityId': opportunityId,
      'appliedAt': now,
      'notes': notes ?? '',
      'preferredPosition': preferredPosition ?? '',
      'status': 'pending',
    });
    await _storage.write(
      key: 'applied_opportunities_list',
      value: jsonEncode(list),
    );
  }

  /// إنشاء جلسة دفع Geidea وإرجاع بيانات الجلسة (redirectUrl, sessionId, orderId)
  Future<Map<String, dynamic>> createGeideaSession({
    required double amount,
    required String currency,
    required String customerEmail,
    String? customerName,
    String? merchantReferenceId,
    Map<String, dynamic>? metadata,
  }) async {
    // Geidea live merchant account (3448c010-87b1-41e7-9771-cac444268cfb) is strictly
    // an Egyptian merchant terminal (EGP). Non-EGP currencies are rejected by Geidea PGW with '005 عملة خاطئة'.
    const effectiveCurrency = 'EGP';

    // التحويل الصارم إلى الجنيه المصري بالسعر اللحظي المعتمد في حال كانت العملة غير الجنيه
    final originalCurrency = currency.trim().toUpperCase();
    double finalEgpAmount = amount;
    double exchangeRate = 1.0;
    bool isConverted = false;

    if (originalCurrency.isNotEmpty && originalCurrency != 'EGP') {
      final conversion = await CurrencyService.instance.convertToEgp(amount, originalCurrency);
      finalEgpAmount = conversion.convertedAmountEgp;
      exchangeRate = conversion.exchangeRate;
      isConverted = true;
      debugPrint('💱 [DataService.createGeideaSession] Converted $amount $originalCurrency -> $finalEgpAmount EGP (Rate: $exchangeRate)');
    } else {
      finalEgpAmount = double.parse(amount.toStringAsFixed(2));
    }

    final enrichedMetadata = <String, dynamic>{
      ...?metadata,
      'originalAmount': amount,
      'originalCurrency': originalCurrency,
      'exchangeRate': exchangeRate,
      'isConverted': isConverted,
      'chargedAmountEgp': finalEgpAmount,
      'chargedCurrency': effectiveCurrency,
    };

    final payload = <String, dynamic>{
      'amount': finalEgpAmount,
      'currency': effectiveCurrency,
      'customerEmail': customerEmail,
      'returnUrl': 'https://www.el7lm.com/payment/success',
      'callbackUrl': 'https://www.el7lm.com/api/geidea/callback',
    };
    if (customerName != null) payload['customerName'] = customerName;
    if (merchantReferenceId != null) {
      payload['merchantReferenceId'] = merchantReferenceId;
    }
    payload['metadata'] = enrichedMetadata;

    Map<String, dynamic>? result;

    // 1. محاولة إنشاء الجلسة عبر الـ API الخلفي أولاً
    try {
      final response = await _api.post(
        '/api/geidea/create-session',
        body: payload,
        accessToken: _auth.accessToken,
      );
      if (response['success'] == true &&
          (response['redirectUrl'] != null || response['sessionId'] != null)) {
        result = Map<String, dynamic>.from(response);
      } else {
        debugPrint('[DataService] API create-session returned error: ${response['error']} - falling back to direct Geidea');
      }
    } catch (e) {
      debugPrint('[DataService] API create-session network/auth error: $e - falling back to direct Geidea');
    }

    // 2. الرجوع المباشر لبوابة Geidea الحية بالبيانات المعتمدة
    result ??= await _createDirectGeideaSession(
      amount: finalEgpAmount,
      currency: effectiveCurrency,
      customerEmail: customerEmail,
      customerName: customerName,
      merchantReferenceId: merchantReferenceId,
      metadata: enrichedMetadata,
    );

    // تضمين تفاصيل التحويل في النتيجة لضمان اتساق الواجهات
    result['originalAmount'] = amount;
    result['originalCurrency'] = originalCurrency;
    result['convertedAmountEgp'] = finalEgpAmount;
    result['exchangeRate'] = exchangeRate;
    result['isConverted'] = isConverted;

    return result;
  }

  /// إنشاء جلسة الدفع مباشرة عبر API جيديا الرسمي (مضمونة ومباشرة للتطبيق)
  Future<Map<String, dynamic>> _createDirectGeideaSession({
    required double amount,
    required String currency,
    required String customerEmail,
    String? customerName,
    String? merchantReferenceId,
    Map<String, dynamic>? metadata,
  }) async {
    const merchantPublicKey = '3448c010-87b1-41e7-9771-cac444268cfb';
    const apiPassword = 'ecba1701-4889-4357-ba09-4d8d864f6d64';
    const baseUrl = 'https://api.merchant.geidea.net';

    final rawRef = (merchantReferenceId != null && merchantReferenceId.isNotEmpty)
        ? merchantReferenceId.toUpperCase()
        : 'EL7LM${DateTime.now().millisecondsSinceEpoch}';
    final prefixedRef = rawRef.startsWith('EL7LM') ? rawRef : 'EL7LM$rawRef';
    final cleanRefId = prefixedRef.replaceAll(RegExp(r'[^A-Z0-9]'), '');
    final finalRefId = cleanRefId.substring(0, cleanRefId.length > 30 ? 30 : cleanRefId.length);

    final now = DateTime.now().toUtc();
    String pad(int n) => n.toString().padLeft(2, '0');
    final timestamp = '${now.year}/${pad(now.month)}/${pad(now.day)} ${pad(now.hour)}:${pad(now.minute)}:${pad(now.second)}';
    final amountStr = amount.toStringAsFixed(2);
    // Egyptian merchant terminal requires EGP:
    const upperCurrency = 'EGP';

    // Payload: MerchantPublicKey + Amount + Currency + MerchantReferenceId + Timestamp
    final sigPayload = '$merchantPublicKey$amountStr$upperCurrency$finalRefId$timestamp';
    final keyBytes = utf8.encode(apiPassword);
    final dataBytes = utf8.encode(sigPayload);
    final hmac = Hmac(sha256, keyBytes);
    final signature = base64.encode(hmac.convert(dataBytes).bytes);

    final basicAuth = base64.encode(utf8.encode('$merchantPublicKey:$apiPassword'));

    final bodyMap = <String, dynamic>{
      'amount': amount,
      'currency': upperCurrency,
      'merchantReferenceId': finalRefId,
      'timestamp': timestamp,
      'signature': signature,
      'callbackUrl': 'https://www.el7lm.com/api/geidea/callback',
      'returnUrl': 'https://www.el7lm.com/payment/success',
      'language': 'ar',
      'showReceipt': true,
      'showReceiptPage': true,
      'customer': {
        'email': customerEmail.trim().isNotEmpty ? customerEmail.trim() : 'support@el7lm.com',
        'firstName': (customerName != null && customerName.trim().isNotEmpty)
            ? customerName.trim().split(' ').first
            : 'Customer',
        'lastName': (customerName != null && customerName.trim().split(' ').length > 1)
            ? customerName.trim().split(' ').sublist(1).join(' ')
            : 'EL7LM',
      },
    };
    if (metadata != null) {
      bodyMap['metadata'] = metadata;
    }

    final res = await http.post(
      Uri.parse('$baseUrl/payment-intent/api/v2/direct/session'),
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': 'Basic $basicAuth',
      },
      body: jsonEncode(bodyMap),
    );

    final resData = jsonDecode(res.body) as Map<String, dynamic>;
    final responseCode = resData['responseCode'] ?? resData['code'];
    if (res.statusCode != 200 || responseCode != '000') {
      final msg = resData['detailedResponseMessage'] ??
          resData['responseMessage'] ??
          resData['message'] ??
          'فشل إنشاء جلسة الدفع';
      debugPrint('[DataService] Direct Geidea session failed: $msg (Code: $responseCode)');
      throw ApiException(msg, translationKey: 'paymentSessionFailed');
    }

    final dynamic sessionData = resData['session'] ?? resData;
    final sessionMap = (sessionData is Map) ? Map<String, dynamic>.from(sessionData) : <String, dynamic>{};
    final sessionId = sessionMap['id'] ?? sessionMap['sessionId'] ?? resData['sessionId'] ?? finalRefId;
    final redirectUrl = sessionMap['redirectUrl'] ??
        sessionMap['url'] ??
        resData['redirectUrl'] ??
        'https://www.merchant.geidea.net/hpp/checkout/?$sessionId';

    debugPrint('[DataService] ✅ Direct Geidea session created successfully: $sessionId');
    return {
      'success': true,
      'sessionId': sessionId,
      'orderId': resData['orderId'] ?? finalRefId,
      'redirectUrl': redirectUrl,
      'message': 'تم إنشاء جلسة الدفع بنجاح',
    };
  }

  /// إنشاء معرف UUID v4 عشوائي مطابق للمواصفات
  String _generateUuid() {
    final rnd = math.Random.secure();
    final bytes = List<int>.generate(16, (_) => rnd.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  /// جلب كل البطولات الجارية والنشطة والمتاحة عبر جدولي tournaments و tournament_new في Supabase مع دمج API
  Future<List<Map<String, dynamic>>> fetchTournaments() async {
    final Map<String, Map<String, dynamic>> combined = {};

    void addTournament(Map<dynamic, dynamic> raw) {
      final t = Map<String, dynamic>.from(raw);
      final id = '${t['id'] ?? ''}'.trim();
      if (id.isEmpty) return;

      final feeVal = t['entryFee'] ?? t['entry_fee'] ?? t['fee'] ?? t['registrationFee'] ?? t['price'];
      double fee = 0.0;
      if (feeVal is num) {
        fee = feeVal.toDouble();
      } else if (feeVal != null) {
        fee = double.tryParse('$feeVal') ?? 0.0;
      }

      final name = '${t['name'] ?? t['title'] ?? 'بطولة'}'.trim();
      final status = '${t['status'] ?? ''}'.toLowerCase();
      final isActive = t['isActive'] == true ||
          t['is_active'] == true ||
          status == 'open' ||
          status == 'active' ||
          status == 'ongoing' ||
          t['is_public'] == true;

      final currency = '${t['currency'] ?? 'EGP'}'.toUpperCase();
      final logoVal = t['logo'] ??
          t['logo_url'] ??
          t['logoUrl'] ??
          t['image'] ??
          t['image_url'] ??
          t['imageUrl'] ??
          t['cover_image'] ??
          t['coverImage'] ??
          t['cover_url'] ??
          t['banner'] ??
          t['banner_url'] ??
          t['thumbnail'] ??
          t['photo'];

      combined[id] = {
        ...t,
        'id': id,
        'name': name,
        'title': name,
        'description': '${t['description'] ?? ''}',
        'location': '${t['location'] ?? t['city'] ?? t['country'] ?? ''}',
        'city': '${t['city'] ?? t['location'] ?? ''}',
        'country': '${t['country'] ?? ''}',
        'startDate': '${t['startDate'] ?? t['start_date'] ?? ''}',
        'endDate': '${t['endDate'] ?? t['end_date'] ?? ''}',
        'registrationDeadline': '${t['registrationDeadline'] ?? t['registration_deadline'] ?? ''}',
        'entryFee': fee,
        'fee': fee,
        'registrationFee': fee,
        'currency': currency.isNotEmpty ? currency : 'EGP',
        'isPaid': fee > 0 || t['isPaid'] == true || t['is_paid'] == true,
        'isActive': isActive,
        'status': status.isNotEmpty ? status : (isActive ? 'active' : 'upcoming'),
        'logo': logoVal != null ? '$logoVal'.trim() : '',
        'logo_url': logoVal != null ? '$logoVal'.trim() : '',
        'prizes': '${t['prizes'] ?? ''}',
        'rules': '${t['rules'] ?? ''}',
        'contactInfo': '${t['contactInfo'] ?? t['contact_info'] ?? ''}',
        'createdAt': '${t['createdAt'] ?? t['created_at'] ?? ''}',
      };
    }

    // 1. الاستعلام من جدول tournaments في Supabase
    if (AppConfig.hasSupabaseConfiguration) {
      try {
        final List<dynamic> t1 = await Supabase.instance.client
            .from('tournaments')
            .select('*')
            .order('createdAt', ascending: false);
        for (final row in t1.whereType<Map>()) {
          addTournament(row);
        }
      } catch (e) {
        debugPrint('[DataService] tournaments query note: $e');
      }

      // 2. الاستعلام من جدول tournament_new في Supabase (يشمل كاس العرب والبطولات المفتوحة)
      try {
        final List<dynamic> t2 = await Supabase.instance.client
            .from('tournament_new')
            .select('*')
            .order('created_at', ascending: false);
        for (final row in t2.whereType<Map>()) {
          addTournament(row);
        }
      } catch (e) {
        debugPrint('[DataService] tournament_new query note: $e');
      }
    }

    // 3. الرجوع للـ API endpoint لدمج أي بطولات محلية إضافية
    if (combined.isEmpty) {
      try {
        final response = await _api.get('/api/tournament-portal/tournaments');
        final data = response['data'] ?? response['tournaments'] ?? response;
        if (data is List) {
          for (final row in data.whereType<Map>()) {
            addTournament(row);
          }
        }
      } catch (e) {
        debugPrint('[DataService] API fallback note: $e');
      }
    }

    final list = combined.values.toList();
    // ترتيب: البطولات النشطة والجارية في المقدمة، ثم الأحدث تاريخاً
    list.sort((a, b) {
      final aActive = a['isActive'] == true ? 1 : 0;
      final bActive = b['isActive'] == true ? 1 : 0;
      if (aActive != bActive) return bActive.compareTo(aActive);
      final aDate = '${a['createdAt'] ?? ''}';
      final bDate = '${b['createdAt'] ?? ''}';
      return bDate.compareTo(aDate);
    });

    return list;
  }

  /// تسجيل مجاني في بطولة (بدون دفع)
  Future<void> registerForTournament(String tournamentId) async {
    if (tournamentId.isEmpty) return;
    if (!AppConfig.hasSupabaseConfiguration) return;
    final userId = _auth.authUserId;
    if (userId == null || userId.isEmpty) {
      throw const ApiException(
        'You must be logged in to register.',
        translationKey: 'mustBeLoggedIn',
      );
    }
    final client = Supabase.instance.client;
    final now = DateTime.now().toUtc().toIso8601String();
    final regId = _generateUuid();
    final displayName = _auth.currentDisplayName.isNotEmpty ? _auth.currentDisplayName : 'لاعب';
    final email = _auth.currentUserEmail ?? '$userId@el7lm.app';
    final phone = _auth.currentUserPhone;

    await client.from('tournament_registrations').insert({
      'id': regId,
      'tournamentId': tournamentId,
      'playerId': userId,
      'userId': userId,
      'playerName': displayName,
      'playerEmail': email,
      'playerPhone': phone,
      'status': 'pending',
      'paymentStatus': 'free',
      'paymentMethod': 'free',
      'paymentAmount': 0,
      'totalAmount': 0,
      'registrationType': 'individual',
      'createdAt': now,
      'registrationDate': now,
    });
  }

  /// تسجيل دفع ناجح لبطولة بعد السداد عبر جيديا
  Future<void> recordTournamentPaymentSuccess({
    required String tournamentId,
    required double amount,
    required String currency,
    String? orderId,
    String? tournamentName,
  }) async {
    if (tournamentId.isEmpty) return;
    if (!AppConfig.hasSupabaseConfiguration) return;
    final userId = _auth.authUserId ?? 'anonymous_player';
    final client = Supabase.instance.client;
    final now = DateTime.now().toUtc().toIso8601String();
    final regId = _generateUuid();
    final displayName = _auth.currentDisplayName.isNotEmpty ? _auth.currentDisplayName : 'لاعب';
    final email = _auth.currentUserEmail ?? '$userId@el7lm.app';
    final phone = _auth.currentUserPhone;

    try {
      await client.from('tournament_registrations').insert({
        'id': regId,
        'tournamentId': tournamentId,
        'playerId': userId,
        'userId': userId,
        'organizerId': userId,
        'playerName': displayName,
        'teamName': displayName,
        'playerEmail': email,
        'accountEmail': email,
        'playerPhone': phone,
        'accountPhone': phone,
        'status': 'paid',
        'paymentStatus': 'paid',
        'paymentMethod': 'geidea',
        'paymentAmount': amount.round(),
        'totalAmount': amount.round(),
        'amount': amount.round(),
        'currency': currency,
        'geideaOrderId': orderId,
        'registrationType': 'individual',
        'players': [
          {
            'id': userId,
            'name': displayName,
            'email': email,
            'phone': phone,
          }
        ],
        'createdAt': now,
        'registeredAt': now,
        'registrationDate': now,
        'paymentDate': now,
      });
      debugPrint('[DataService] ✅ Recorded tournament payment registration: $regId');

      // 🔔 إنشاء إشعار فوري داخل التطبيق للمستخدم (يظهر في أيقونة الجرس)
      final notifId = _generateUuid();
      final titleText = tournamentName != null && tournamentName.isNotEmpty
          ? 'تم تأكيد اشتراكك في $tournamentName 🏆'
          : 'تم تأكيد الدفع والاشتراك بنجاح! 🏆';
      final orderStr = (orderId != null && orderId.isNotEmpty) ? ' (رقم العملية: $orderId)' : '';
      final msgText = 'تم سداد رسوم الاشتراك ($amount $currency) وتأكيد تسجيلك في البطولة بنجاح$orderStr.';

      await client.from('notifications').insert({
        'id': notifId,
        'userId': userId,
        'title': titleText,
        'message': msgText,
        'body': msgText,
        'type': 'payment_success',
        'priority': 'high',
        'isRead': false,
        'read': false,
        'actionUrl': '/tournaments',
        'metadata': {
          'tournamentId': tournamentId,
          'tournamentName': tournamentName,
          'orderId': orderId,
          'amount': amount,
          'currency': currency,
          'paymentMethod': 'geidea',
        },
        'createdAt': now,
        'updatedAt': now,
      });
      debugPrint('[DataService] 🔔 Recorded in-app payment success notification: $notifId');
    } catch (e) {
      debugPrint('[DataService] ⚠️ Note saving payment registration/notification to Supabase: $e');
    }
  }

  /// تسجيل اشتراك لحظي في بطولة (انستاباي / فوراً) بحالة معلقة pending لحين مراجعة وتأكيد الإيصال
  Future<void> recordInstantTournamentRegistration({
    required String tournamentId,
    required double amount,
    required String currency,
    required String method, // 'instapay' | 'fawran'
    String? tournamentName,
  }) async {
    if (tournamentId.isEmpty) return;
    if (!AppConfig.hasSupabaseConfiguration) return;
    final userId = _auth.authUserId ?? 'anonymous_player';
    final client = Supabase.instance.client;
    final now = DateTime.now().toUtc().toIso8601String();
    final regId = _generateUuid();
    final displayName = _auth.currentDisplayName.isNotEmpty ? _auth.currentDisplayName : 'لاعب';
    final email = _auth.currentUserEmail ?? '$userId@el7lm.app';
    final phone = _auth.currentUserPhone;
    final methodName = method == 'instapay' ? 'انستاباي (InstaPay)' : 'فوراً (Fawran)';

    try {
      await client.from('tournament_registrations').insert({
        'id': regId,
        'tournamentId': tournamentId,
        'playerId': userId,
        'userId': userId,
        'organizerId': userId,
        'playerName': displayName,
        'teamName': displayName,
        'playerEmail': email,
        'accountEmail': email,
        'playerPhone': phone,
        'accountPhone': phone,
        'status': 'pending', // معلق لحين تأكيد المنظمين
        'paymentStatus': 'pending', // الدفع قيد المراجعة
        'paymentMethod': method,
        'paymentAmount': amount.round(),
        'totalAmount': amount.round(),
        'amount': amount.round(),
        'currency': currency,
        'notes': 'طلب اشتراك دفع لحظي عبر $methodName، بانتظار مراجعة وتأكيد إيصال التحويل.',
        'registrationType': 'individual',
        'players': [
          {
            'id': userId,
            'name': displayName,
            'email': email,
            'phone': phone,
          }
        ],
        'createdAt': now,
        'registeredAt': now,
        'registrationDate': now,
      });
      debugPrint('[DataService] ✅ Recorded instant tournament registration (pending): $regId');

      // إشعار داخل التطبيق للمستخدم بحالة التعليق
      final notifId = _generateUuid();
      final titleText = tournamentName != null && tournamentName.isNotEmpty
          ? 'طلب اشتراكك في $tournamentName قيد المراجعة ⏳'
          : 'طلب الاشتراك قيد المراجعة ⏳';
      final msgText = 'تم استلام طلب اشتراكك عبر $methodName ($amount $currency). حالة الاشتراك الآن (معلق / Pending) لحين مراجعة وتأكيد المنظمين لإيصال التحويل.';

      await client.from('notifications').insert({
        'id': notifId,
        'userId': userId,
        'title': titleText,
        'message': msgText,
        'body': msgText,
        'type': 'payment_pending',
        'priority': 'normal',
        'isRead': false,
        'read': false,
        'actionUrl': '/tournaments',
        'metadata': {
          'tournamentId': tournamentId,
          'tournamentName': tournamentName,
          'amount': amount,
          'currency': currency,
          'paymentMethod': method,
          'status': 'pending',
        },
        'createdAt': now,
        'updatedAt': now,
      });
      debugPrint('[DataService] 🔔 Recorded in-app pending notification: $notifId');
    } catch (e) {
      debugPrint('[DataService] ⚠️ Note saving instant tournament registration: $e');
    }
  }

  /// جلب حالات تسجيل المستخدم في البطولات (لتحديد ما إذا كان مسجلاً أو قيد المراجعة)
  Future<Map<String, String>> fetchUserTournamentRegistrationStatuses() async {
    if (!AppConfig.hasSupabaseConfiguration) return const {};
    try {
      final ids = await _resolveUserIds();
      if (ids.isEmpty) return const {};

      final rows = await Supabase.instance.client
          .from('tournament_registrations')
          .select('tournamentId, status, paymentStatus')
          .inFilter('userId', ids);

      final map = <String, String>{};
      for (final r in (rows as List)) {
        final rMap = Map<String, dynamic>.from(r as Map);
        final tid = '${rMap['tournamentId'] ?? ''}';
        if (tid.isEmpty) continue;
        final status = '${rMap['status'] ?? rMap['paymentStatus'] ?? 'pending'}'.toLowerCase();
        // Paid / approved takes priority
        if (map[tid] == 'paid' || map[tid] == 'approved') continue;
        map[tid] = status;
      }
      return map;
    } catch (e) {
      debugPrint('[DataService] Error fetching user tournament registration statuses: $e');
      return const {};
    }
  }

  /// تسجيل إشعار إلغاء أو فشل الدفع
  Future<void> recordTournamentPaymentCancelled({
    required String tournamentId,
    required double amount,
    required String currency,
    String? tournamentName,
    String? reason,
  }) async {
    if (!AppConfig.hasSupabaseConfiguration) return;
    final userId = _auth.authUserId;
    if (userId == null || userId.isEmpty) return;
    final client = Supabase.instance.client;
    final now = DateTime.now().toUtc().toIso8601String();
    final notifId = _generateUuid();

    final titleText = tournamentName != null && tournamentName.isNotEmpty
        ? 'إلغاء دفع اشتراك $tournamentName ⚠️'
        : 'إلغاء عملية الدفع ⚠️';
    final reasonStr = (reason != null && reason.trim().isNotEmpty) ? ': $reason' : '';
    final msgText = 'تم إلغاء عملية الدفع لاشتراك البطولة بمبلغ ($amount $currency)$reasonStr. يمكنك المحاولة مجدداً في أي وقت.';

    try {
      await client.from('notifications').insert({
        'id': notifId,
        'userId': userId,
        'title': titleText,
        'message': msgText,
        'body': msgText,
        'type': 'payment_cancelled',
        'priority': 'normal',
        'isRead': false,
        'read': false,
        'actionUrl': '/tournaments',
        'metadata': {
          'tournamentId': tournamentId,
          'tournamentName': tournamentName,
          'amount': amount,
          'currency': currency,
          'reason': reason,
        },
        'createdAt': now,
        'updatedAt': now,
      });
      debugPrint('[DataService] 🔔 Recorded in-app payment cancellation notification: $notifId');
    } catch (e) {
      debugPrint('[DataService] ⚠️ Note saving payment cancellation notification: $e');
    }
  }

  Future<List<Map<String, dynamic>>> fetchAppliedOpportunities() async {
    final existingRaw = await _storage.read(key: 'applied_opportunities_list');
    if (existingRaw == null || existingRaw.isEmpty) return const [];
    try {
      final list = jsonDecode(existingRaw) as List<dynamic>;
      return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    } catch (_) {
      return const [];
    }
  }

  Future<UserProfile> fetchProfile(AccountType accountType) {
    final existing = _profilesInFlight[accountType];
    if (existing != null) return existing;
    late final Future<UserProfile> pending;
    pending = _fetchProfile(accountType).whenComplete(() {
      if (identical(_profilesInFlight[accountType], pending)) {
        _profilesInFlight.remove(accountType);
      }
    });
    _profilesInFlight[accountType] = pending;
    return pending;
  }

  Future<UserProfile> _fetchProfile(AccountType accountType) async {
    try {
      _requireSupabase();
      final client = Supabase.instance.client;
      final authId = _auth.authUserId;
      final legacyId = await _auth.legacyUserId();
      final table = _tableFor(accountType);

      Map<String, dynamic>? specific;
      for (final id in {
        authId,
        legacyId,
      }.whereType<String>().where((e) => e.isNotEmpty)) {
        try {
          specific = await client
              .from(table)
              .select()
              .eq('id', id)
              .maybeSingle();
          specific ??= await client
              .from(table)
              .select()
              .eq('uid', id)
              .maybeSingle();
          if (specific != null) break;
        } catch (_) {}
      }

      Map<String, dynamic>? user;
      for (final id in {
        authId,
        legacyId,
      }.whereType<String>().where((e) => e.isNotEmpty)) {
        try {
          user = await client.from('users').select().eq('id', id).maybeSingle();
          user ??= await client
              .from('users')
              .select()
              .eq('uid', id)
              .maybeSingle();
          if (user != null) break;
        } catch (_) {}
      }

      final merged = <String, dynamic>{...?specific};
      merged['name'] ??=
          specific?['full_name'] ?? user?['displayName'] ?? user?['full_name'];
      merged['email'] ??= user?['email'];
      // Resolve phone robustly (avoid dummy values like 'test' or malformed numbers)
      String? resolvedPhone;
      for (final p in [
        specific?['phone'],
        specific?['phoneNumber'],
        user?['phone'],
        user?['phoneNumber'],
        client.auth.currentUser?.phone,
        client.auth.currentUser?.userMetadata?['phone'],
      ]) {
        if (p != null) {
          final s = '$p'.trim();
          final digits = s.replaceAll(RegExp(r'\D'), '');
          if (digits.length >= 7 && !s.toLowerCase().contains('test')) {
            resolvedPhone = s;
            break;
          }
        }
      }
      if (resolvedPhone == null) {
        final idCandidate =
            '${specific?['id'] ?? user?['id'] ?? legacyId ?? authId ?? ''}';
        final digits = idCandidate.replaceAll(RegExp(r'\D'), '');
        if (digits.length >= 9) {
          resolvedPhone = digits;
        }
      }
      merged['phone'] = resolvedPhone ?? merged['phone'];
      if (accountType == AccountType.player) {
        merged['name'] ??= merged['full_name'] ?? merged['displayName'];
        merged['chronic_diseases'] ??=
            merged['chronic_details'] ?? merged['chronic_conditions'];
        merged['position'] ??= merged['primary_position'];
        if (merged['social_links'] is List) {
          for (final link in merged['social_links'] as List) {
            if (link is Map) {
              final platform = '${link['platform'] ?? ''}'.toLowerCase();
              if (platform == 'instagram') {
                merged['instagram_handle'] ??= link['handle'] ?? link['url'];
              } else if (platform == 'transfermarkt') {
                merged['transfermarkt_url'] ??= link['url'];
              }
            }
          }
        }
        final edu = '${merged['education_level'] ?? ''}'.trim();
        if (const {'bachelors', 'masters', 'phd'}.contains(edu) &&
            (merged['university_name'] == null ||
                '${merged['university_name']}'.isEmpty)) {
          merged['university_name'] = merged['school_name'];
        }
        try {
          await _enrichPlayerOrganization(client, merged);
          await _resolvePlayerMedia(client, merged);
        } catch (_) {}
      }
      final loaded = UserProfile(
        userId:
            '${specific?['id'] ?? user?['id'] ?? legacyId ?? authId ?? 'guest'}',
        accountType: accountType.value,
        values: merged,
      );
      profileNotifier.value = loaded;
      final foundId = '${specific?['id'] ?? user?['id'] ?? ''}'.trim();
      if (foundId.isNotEmpty) {
        _auth.saveLegacyUserId(foundId);
      }
      return loaded;
    } catch (_) {
      final authId = _auth.authUserId;
      final legacyId = await _auth.legacyUserId();
      return UserProfile(
        userId: authId ?? legacyId ?? 'guest_player',
        accountType: accountType.value,
        values: const {'name': 'لاعب الحلم', 'position': 'ST', 'foot': 'right'},
      );
    }
  }

  Future<void> savePlayerProfile(
    UserProfile profile,
    Map<String, dynamic> updates, {
    bool strict = false,
  }) async {
    await saveOrganizationProfile(profile, updates, strict: strict);
  }

  Future<void> saveOrganizationProfile(
    UserProfile profile,
    Map<String, dynamic> updates, {
    bool strict = false,
  }) async {
    _requireSupabase();
    final submittedEmail = '${updates['email'] ?? ''}'.trim();
    if (submittedEmail.isNotEmpty &&
        !ContactValidator.email(submittedEmail).isValid) {
      throw const FormatException('profileChatInvalidEmail');
    }
    final submittedPhone = '${updates['phone'] ?? ''}'.trim();
    final registeredPhone =
        '${profile.values['phone'] ?? profile.values['phoneNumber'] ?? ''}'
            .trim();
    final regPhoneDigits = registeredPhone.replaceAll(RegExp(r'\D'), '');
    if (submittedPhone.isNotEmpty &&
        registeredPhone.isNotEmpty &&
        regPhoneDigits.length >= 7 &&
        !registeredPhone.toLowerCase().contains('test') &&
        !ContactValidator.samePhone(submittedPhone, registeredPhone)) {
      throw const FormatException('profilePhoneMustMatchLogin');
    }
    final client = Supabase.instance.client;
    if (updates.isEmpty) return;
    final merged = profile.mergeUpdates(updates);
    final accountType = AccountType.fromValue(profile.accountType);
    final table = _tableFor(accountType);

    final nonColumnKeys = {
      'userId',
      'accountType',
      'values',
      'rawPayload',
      'editRequestStatus',
      'edit_request_status',
      'is_edit_pending',
      'edit_request_date',
      '_organization',
      'email', // Email column is protected and updated securely via /api/auth/update-email
    };
    final payload = <String, dynamic>{'id': profile.userId};
    // Send only fields that the player actually changed.  Sending the merged
    // web/mobile profile used to include legacy keys that are not columns in
    // every deployment, making a valid edit fail as a whole.
    updates.forEach((key, value) {
      if (!key.startsWith('_') && !nonColumnKeys.contains(key)) {
        payload[key] = value;
      }
    });

    if (table == 'players') {
      if (payload.containsKey('name') && !payload.containsKey('full_name')) {
        payload['full_name'] = payload['name'];
      }
      if (payload.containsKey('position') &&
          !payload.containsKey('primary_position')) {
        payload['primary_position'] = payload['position'];
      }
      if (payload.containsKey('chronic_diseases')) {
        final cd = payload['chronic_diseases'];
        final hasCondition = (cd != null &&
            '$cd'.trim().isNotEmpty &&
            '$cd'.trim() != 'لا يوجد' &&
            '$cd'.trim().toLowerCase() != 'none');
        payload['chronic_details'] = cd;
        payload['chronic_conditions'] = hasCondition;
        payload['has_chronic_conditions'] = hasCondition;
      }
      if (payload.containsKey('instagram_handle') ||
          payload.containsKey('transfermarkt_url')) {
        final existingLinks = (profile.values['social_links'] is List)
            ? List<dynamic>.from(profile.values['social_links'] as List)
            : <dynamic>[];
        if (payload.containsKey('instagram_handle')) {
          final ig = '${payload['instagram_handle'] ?? ''}'.trim();
          existingLinks.removeWhere((l) =>
              l is Map &&
              '${l['platform'] ?? ''}'.toLowerCase() == 'instagram');
          if (ig.isNotEmpty) {
            existingLinks.add({'platform': 'instagram', 'handle': ig});
          }
        }
        if (payload.containsKey('transfermarkt_url')) {
          final tm = '${payload['transfermarkt_url'] ?? ''}'.trim();
          existingLinks.removeWhere((l) =>
              l is Map &&
              '${l['platform'] ?? ''}'.toLowerCase() == 'transfermarkt');
          if (tm.isNotEmpty) {
            existingLinks.add({'platform': 'transfermarkt', 'url': tm});
          }
        }
        payload['social_links'] = existingLinks;
      }
    }

    if (payload.length > 1) {
      var currentPayload = Map<String, dynamic>.from(payload);
      bool saved = false;

      // 1. Primary path: Save via dedicated server API (uses Supabase Admin Service Role,
      // handles id/uid/user_id matching and bypasses client RLS restrictions safely).
      try {
        final apiRes = await _api.post(
          '/api/user/profile/update',
          body: {
            'userId': profile.userId,
            'accountType': accountType.value,
            'table': table,
            'updates': currentPayload,
          },
          accessToken: _auth.accessToken,
        );
        if (apiRes['success'] == true) {
          saved = true;
        } else {
          debugPrint('[DataService] API profile update returned success=false: ${apiRes['error']}');
        }
      } catch (apiErr) {
        debugPrint(
          '[DataService] API profile update failed or unreachable: $apiErr',
        );
        if (!AppConfig.apiBaseUrl.contains('el7lm.com')) {
          try {
            final fbRes = await http.post(
              Uri.parse('https://www.el7lm.com/api/user/profile/update'),
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                if (_auth.accessToken != null)
                  'Authorization': 'Bearer ${_auth.accessToken}',
              },
              body: jsonEncode({
                'userId': profile.userId,
                'accountType': accountType.value,
                'table': table,
                'updates': currentPayload,
              }),
            );
            if (fbRes.statusCode == 200) {
              final decoded = jsonDecode(fbRes.body);
              if (decoded['success'] == true) {
                saved = true;
                debugPrint('[DataService] Fallback to el7lm.com succeeded');
              }
            }
          } catch (fbErr) {
            debugPrint('[DataService] Fallback to el7lm.com also failed: $fbErr');
          }
        }
      }

      // 2. Fallback path: Direct Supabase client update if API was unreachable
      while (!saved && currentPayload.length > 1) {
        try {
          final res = await client
              .from(table)
              .update(currentPayload)
              .eq('id', profile.userId)
              .select();
          if (res.isEmpty) {
            await client.from(table).upsert(currentPayload);
          }
          saved = true;
        } catch (e) {
          final errStr = e.toString();
          final missingColMatch = RegExp(
            r"(?:Could not find the '([a-zA-Z0-9_]+)' column|column (?:\w+\.)?([a-zA-Z0-9_]+) does not exist)",
            caseSensitive: false,
          ).firstMatch(errStr);

          final missingCol =
              missingColMatch?.group(1) ?? missingColMatch?.group(2);
          if (missingCol != null && currentPayload.containsKey(missingCol)) {
            debugPrint(
              'Column "$missingCol" not found in $table table cache. Dropping and retrying...',
            );
            currentPayload.remove(missingCol);
            continue;
          }

          debugPrint('Error saving to $table: $e');
          if (strict) rethrow;
          break;
        }
      }
    }

    if (submittedEmail.isNotEmpty && updates.containsKey('email')) {
      try {
        await _api.post(
          '/api/auth/update-email',
          body: {
            'userId': profile.userId,
            'userCollection': table,
            'email': submittedEmail,
          },
        );
      } catch (e) {
        debugPrint('Error updating email via API: $e');
        if (strict && payload.length <= 1) rethrow;
      }
    }

    try {
      final userPayload = <String, dynamic>{
        'isProfileComplete': true,
        'updatedAt': DateTime.now().toUtc().toIso8601String(),
      };
      final nameVal =
          updates['name'] ??
          updates['full_name'] ??
          updates['academy_name'] ??
          merged['name'] ??
          merged['full_name'] ??
          merged['academy_name'];
      if (nameVal != null) {
        userPayload['displayName'] = nameVal;
        userPayload['full_name'] = nameVal;
      }
      if (updates['phone'] != null || merged['phone'] != null) {
        userPayload['phoneNumber'] = updates['phone'] ?? merged['phone'];
      }
      await client.from('users').update(userPayload).eq('id', profile.userId);
    } catch (_) {}
    profileNotifier.value = UserProfile(
      userId: profile.userId,
      accountType: profile.accountType,
      values: merged,
    );
  }

  Future<String> uploadProfileImage({
    required Uint8List bytes,
    required String extension,
    required String contentType,
  }) async {
    return uploadPlayerMedia(
      bytes: bytes,
      extension: extension,
      contentType: contentType,
      isVideo: false,
    );
  }

  Future<String> uploadPlayerMedia({
    required Uint8List bytes,
    required String extension,
    required String contentType,
    required bool isVideo,
    bool isDocument = false,
  }) async {
    final ownerId = _auth.authUserId ?? await _auth.legacyUserId() ?? 'user';
    final safeExtension = extension.toLowerCase().replaceAll(
      RegExp(r'[^a-z0-9]'),
      '',
    );
    final ext = safeExtension.isEmpty
        ? (isVideo ? 'mp4' : (isDocument ? 'pdf' : 'jpg'))
        : safeExtension;
    final timeStamp = DateTime.now().microsecondsSinceEpoch;
    final fileName = '${ownerId}_$timeStamp.$ext';
    final mimeType = contentType.isNotEmpty
        ? contentType
        : (isVideo
            ? 'video/mp4'
            : (isDocument ? 'application/pdf' : 'image/jpeg'));

    // 1. Primary: Direct Cloudflare R2 Presigned Upload (for Videos, Images & Documents)
    final token = await _auth.getFreshAccessToken() ?? _auth.accessToken;
    try {
      final presignedRes = await _api.post(
        '/api/media/presigned-url',
        body: {
          'fileName': fileName,
          'fileType': mimeType,
          'fileSize': bytes.lengthInBytes,
          'userId': ownerId,
          'ownerId': ownerId,
        },
        accessToken: token,
      );

      final presignedUrl = presignedRes['presignedUrl']?.toString();
      final publicUrl = presignedRes['publicUrl']?.toString();
      final storagePath = presignedRes['storagePath']?.toString();
      final videoId = presignedRes['videoId']?.toString();

      if (presignedUrl != null &&
          publicUrl != null &&
          !presignedUrl.contains('.r2.cloudflarestorage.com/assets/')) {
        final uploadHeaders = <String, String>{
          'Content-Type': mimeType,
        };
        final r2Upload = await http.put(
          Uri.parse(presignedUrl),
          headers: uploadHeaders,
          body: bytes,
        );

        if (r2Upload.statusCode >= 200 && r2Upload.statusCode < 300) {
          if (isVideo && storagePath != null) {
            try {
              await _api.post(
                '/api/media/presigned-url/complete',
                body: {
                  'videoId': videoId,
                  'storagePath': storagePath,
                  'publicUrl': publicUrl,
                  'title': 'Video $timeStamp',
                  'fileName': fileName,
                  'fileSize': bytes.lengthInBytes,
                  'fileType': mimeType,
                  'userId': ownerId,
                },
                accessToken: token,
              );
            } catch (completeErr) {
              debugPrint('⚠️ Video metadata record warning: $completeErr');
            }
          }
          return publicUrl;
        } else {
          debugPrint('⚠️ R2 Presigned upload failed with status ${r2Upload.statusCode}');
        }
      }
    } catch (r2Err) {
      debugPrint('⚠️ Direct R2 Presigned upload error: $r2Err');
    }

    // 2. Secondary fallback for Media (Images, Videos, Docs <= 35MB): Multipart upload via /api/storage/upload
    if (bytes.lengthInBytes <= 35 * 1024 * 1024) {
      try {
        final uri = Uri.parse('${AppConfig.apiBaseUrl}/api/storage/upload');
        final request = http.MultipartRequest('POST', uri);
        if (token != null && token.isNotEmpty) {
          request.headers['Authorization'] = 'Bearer $token';
        }
        final folder = isVideo ? 'videos' : (isDocument ? 'documents' : 'profile-images');
        request.fields['bucket'] = folder;
        request.fields['path'] = '$folder/$ownerId/${timeStamp}_$fileName';
        request.fields['contentType'] = mimeType;
        request.fields['userId'] = ownerId;
        request.files.add(
          http.MultipartFile.fromBytes('file', bytes, filename: fileName),
        );

        final streamedRes = await request.send();
        final res = await http.Response.fromStream(streamedRes);
        if (res.statusCode >= 200 && res.statusCode < 300) {
          final decoded = jsonDecode(res.body);
          final uploadedUrl = decoded['url'] ?? decoded['publicUrl'];
          if (uploadedUrl != null && '$uploadedUrl'.isNotEmpty) {
            return '$uploadedUrl';
          }
        } else {
          debugPrint('⚠️ /api/storage/upload multipart fallback error: ${res.statusCode} ${res.body}');
        }
      } catch (uploadErr) {
        debugPrint('⚠️ /api/storage/upload multipart fallback error: $uploadErr');
      }
    }

    // 3. Fallback: Supabase Storage if configured and available
    if (AppConfig.hasSupabaseConfiguration) {
      try {
        final client = Supabase.instance.client;
        const targetBucket = 'player-media';
        await client.storage
            .from(targetBucket)
            .uploadBinary(
              fileName,
              bytes,
              fileOptions: FileOptions(
                contentType: mimeType,
                upsert: true,
              ),
            );
        return client.storage.from(targetBucket).getPublicUrl(fileName);
      } catch (supaErr) {
        debugPrint('⚠️ Supabase Storage fallback error: $supaErr');
      }
    }

    // 4. Base64 fallback ONLY for small non-video assets (<= 150 KB, e.g. signatures)
    if (!isVideo && bytes.lengthInBytes <= 150 * 1024) {
      final base64Data = base64Encode(bytes);
      return 'data:$mimeType;base64,$base64Data';
    }

    if (isVideo) {
      throw const ApiException(
        'Failed to upload video to cloud storage.',
        translationKey: 'videoUploadFailed',
      );
    }

    throw const ApiException(
      'Failed to upload media.',
      translationKey: 'mediaUploadFailed',
    );
  }

  Future<List<Map<String, dynamic>>> fetchManagedPlayers(
    AccountType accountType, {
    bool onlyApproved = false,
  }) async {
    _requireSupabase();
    if (accountType == AccountType.player) {
      throw const ApiException(
        'Player accounts cannot create invitation codes.',
        translationKey: 'inviteCodesOrganizationOnly',
      );
    }
    final client = Supabase.instance.client;
    final authId = _auth.authUserId;
    final legacyId = await _auth.legacyUserId();
    final organizationIds = {
      authId,
      legacyId,
    }.whereType<String>().where((value) => value.isNotEmpty).toList();

    final seen = <String>{};
    final players = <Map<String, dynamic>>[];

    final idFields = <String, List<String>>{
      'club': ['club_id', 'clubId', 'organizationId'],
      'academy': ['academy_id', 'academyId', 'organizationId'],
      'trainer': ['trainer_id', 'trainerId', 'organizationId'],
      'agent': ['agent_id', 'agentId', 'organizationId'],
      'marketer': ['organizationId'],
    };

    if (organizationIds.isNotEmpty) {
      for (final organizationId in organizationIds) {
        for (final field in idFields[accountType.value] ?? ['organizationId']) {
          try {
            final rows = await client
                .from('players')
                .select()
                .eq(field, organizationId);
            for (final row in rows) {
              final map = Map<String, dynamic>.from(row);
              final approvalStatus =
                  map['approval_status'] ?? map['status'] ?? 'approved';
              if (onlyApproved &&
                  (approvalStatus == 'pending' || map['is_pending'] == true)) {
                continue;
              }
              if (seen.add('${map['id']}')) players.add(map);
            }
          } catch (_) {}
        }

        // Also query player_join_requests table
        try {
          final rows = await client
              .from('player_join_requests')
              .select()
              .eq('organizationId', organizationId);
          for (final row in rows) {
            final map = Map<String, dynamic>.from(row);
            final status = map['status'] ?? 'pending';
            if (onlyApproved && status != 'approved') continue;

            final reqPlayerId = map['playerId'] ?? map['id'];
            final reqEmail = map['playerEmail'] ?? '';
            final reqPhone = map['playerPhone'] ?? '';

            Map<String, dynamic>? fullPlayerRecord;

            if (reqPlayerId != null && '$reqPlayerId'.isNotEmpty) {
              try {
                final pRes = await client
                    .from('players')
                    .select()
                    .eq('id', reqPlayerId)
                    .maybeSingle();
                if (pRes != null) {
                  fullPlayerRecord = Map<String, dynamic>.from(pRes);
                }
              } catch (_) {}
            }

            if (fullPlayerRecord == null && reqEmail.toString().isNotEmpty) {
              try {
                final pRes = await client
                    .from('players')
                    .select()
                    .eq('email', reqEmail)
                    .maybeSingle();
                if (pRes != null) {
                  fullPlayerRecord = Map<String, dynamic>.from(pRes);
                }
              } catch (_) {}
            }

            if (fullPlayerRecord == null && reqPhone.toString().isNotEmpty) {
              try {
                final pRes = await client
                    .from('players')
                    .select()
                    .eq('phone', reqPhone)
                    .maybeSingle();
                if (pRes != null) {
                  fullPlayerRecord = Map<String, dynamic>.from(pRes);
                }
              } catch (_) {}
            }

            final effectivePlayerId = fullPlayerRecord?['id'] ?? reqPlayerId;
            if (seen.add('$effectivePlayerId')) {
              final playerMap = <String, dynamic>{
                ...?fullPlayerRecord,
                'id': effectivePlayerId,
                'full_name':
                    fullPlayerRecord?['full_name'] ??
                    map['playerName'] ??
                    'لاعب جديد',
                'primary_position':
                    fullPlayerRecord?['primary_position'] ??
                    map['position'] ??
                    'لاعب',
                'approval_status': status,
                'status': status,
                'is_pending': status == 'pending',
                'requestedAt': map['requestedAt'],
                'join_code': map['referralCode'] ?? '',
              };
              players.add(playerMap);
            }
          }
        } catch (_) {}
      }
    }

    return players;
  }

  Future<void> approvePlayerJoinRequest({
    required String playerId,
    required AccountType accountType,
  }) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    try {
      await client.rpc(
        'approve_organization_join',
        params: {'p_player_id': playerId},
      );
    } on PostgrestException {
      throw const ApiException(
        'The join request could not be approved.',
        translationKey: 'joinActionFailed',
      );
    }
  }

  Future<void> rejectPlayerJoinRequest({
    required String playerId,
    required AccountType accountType,
  }) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    try {
      await client.rpc(
        'reject_organization_join',
        params: {'p_player_id': playerId},
      );
    } on PostgrestException {
      throw const ApiException(
        'The join request could not be rejected.',
        translationKey: 'joinActionFailed',
      );
    }
  }

  Future<Map<String, dynamic>> createInviteCode({
    required AccountType accountType,
    required String organizationName,
    required String description,
    int? maxUsage,
  }) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    // RLS requires organizationId to match auth.uid().
    final organizationId = _auth.authUserId;
    if (organizationId == null) {
      throw const ApiException(
        'Could not identify the account.',
        translationKey: 'accountUnavailable',
      );
    }

    final prefix = switch (accountType) {
      AccountType.club => 'CLB',
      AccountType.academy => 'ACD',
      AccountType.trainer => 'TRN',
      AccountType.agent => 'AGT',
      _ => 'ORG',
    };
    final token = DateTime.now().microsecondsSinceEpoch
        .toRadixString(36)
        .toUpperCase();
    final suffix = token.length <= 6
        ? token.padLeft(6, '0')
        : token.substring(token.length - 6);
    final code = '$prefix$suffix';
    final now = DateTime.now().toUtc().toIso8601String();
    final refId = 'ref_${DateTime.now().microsecondsSinceEpoch}_$code';
    final payload = <String, dynamic>{
      'id': refId,
      'organizationId': organizationId,
      'organizationType': accountType.value,
      'organizationName': organizationName,
      'referralCode': code,
      'inviteLink': '${AppConfig.webBaseUrl}/join/org/$code',
      'description': description.trim().isNotEmpty
          ? description.trim()
          : 'انضم إلى $organizationName',
      'isActive': true,
      'maxUsage': maxUsage,
      'currentUsage': 0,
      'createdAt': now,
      'updatedAt': now,
    };
    await client.from('organization_referrals').insert(payload);
    return payload;
  }

  Future<List<Map<String, dynamic>>> fetchAllInviteCodes() async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final authId = _auth.authUserId;
    final legacyId = await _auth.legacyUserId();
    final organizationIds = {
      authId,
      legacyId,
    }.whereType<String>().where((value) => value.isNotEmpty).toList();

    try {
      if (organizationIds.isEmpty) return const [];

      final seen = <String>{};
      final list = <Map<String, dynamic>>[];
      for (final orgId in organizationIds) {
        final rows = await client
            .from('organization_referrals')
            .select()
            .eq('organizationId', orgId)
            .order('createdAt', ascending: false);
        for (final row in rows) {
          final map = Map<String, dynamic>.from(row);
          if (seen.add('${map['id']}')) list.add(map);
        }
      }
      return list;
    } catch (_) {
      return const [];
    }
  }

  Future<Map<String, dynamic>?> fetchExistingInviteCode() async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final organizationId = _auth.authUserId;
    if (organizationId == null || organizationId.isEmpty) return null;

    try {
      final rows = await client
          .from('organization_referrals')
          .select()
          .eq('organizationId', organizationId)
          .eq('isActive', true)
          .order('createdAt', ascending: false)
          .limit(1);

      if (rows.isNotEmpty) {
        return Map<String, dynamic>.from(rows.first);
      }
    } catch (_) {}
    return null;
  }

  String _tableFor(AccountType type) => switch (type) {
    AccountType.player => 'players',
    AccountType.club => 'clubs',
    AccountType.academy => 'academies',
    AccountType.agent => 'agents',
    AccountType.trainer => 'trainers',
    AccountType.marketer => 'marketers',
  };

  static bool _isDeleted(Map<String, dynamic> data) =>
      data['isDeleted'] == true || data['is_deleted'] == true;

  static Map<String, dynamic> _mergeMissing(
    Map<String, dynamic> preferred,
    Map<String, dynamic>? fallback,
  ) {
    final result = <String, dynamic>{...?fallback, ...preferred};
    for (final entry in (fallback ?? const <String, dynamic>{}).entries) {
      final current = result[entry.key];
      if (current == null || '$current'.trim().isEmpty) {
        result[entry.key] = entry.value;
      }
    }
    return result;
  }

  Future<void> _enrichPlayerOrganization(
    SupabaseClient client,
    Map<String, dynamic> data,
  ) async {
    final organizationId = _firstNonEmpty([
      data['organizationId'],
      data['club_id'],
      data['clubId'],
      data['academy_id'],
      data['academyId'],
      data['trainer_id'],
      data['trainerId'],
      data['agent_id'],
      data['agentId'],
    ]);
    final organizationType = _firstNonEmpty([
      data['organizationType'],
      if (_hasValue(data['club_id']) || _hasValue(data['clubId'])) 'club',
      if (_hasValue(data['academy_id']) || _hasValue(data['academyId']))
        'academy',
      if (_hasValue(data['trainer_id']) || _hasValue(data['trainerId']))
        'trainer',
      if (_hasValue(data['agent_id']) || _hasValue(data['agentId'])) 'agent',
    ]);
    final storedName = _firstNonEmpty([
      data['organizationName'],
      data['club_name'],
      data['clubName'],
      data['academy_name'],
      data['academyName'],
      data['trainer_name'],
      data['trainerName'],
      data['agent_name'],
      data['agentName'],
    ]);
    if (organizationId.isEmpty && storedName.isEmpty) return;

    Map<String, dynamic>? organization;
    final table = switch (organizationType) {
      'club' => 'clubs',
      'academy' => 'academies',
      'trainer' => 'trainers',
      'agent' => 'agents',
      _ => '',
    };
    if (table.isNotEmpty && organizationId.isNotEmpty) {
      try {
        organization = await client
            .from(table)
            .select()
            .eq('id', organizationId)
            .maybeSingle();
        organization ??= await client
            .from(table)
            .select()
            .eq('uid', organizationId)
            .maybeSingle();
      } catch (_) {
        // Stored organization fields remain sufficient if directory RLS changes.
      }
    }

    var logo = _firstNonEmpty([
      organization?['profile_image'],
      organization?['profile_image_url'],
      organization?['logo'],
      organization?['photoURL'],
    ]);
    if (logo.isNotEmpty && !logo.startsWith('http')) {
      final buckets = switch (organizationType) {
        'academy' => ['academyavatar', 'academy-logos'],
        'trainer' => ['traineravatar', 'trainer-logos'],
        'agent' => ['agentavatar', 'agent-logos'],
        _ => ['clubavatar', 'club-logos'],
      };
      logo = client.storage.from(buckets.first).getPublicUrl(logo);
    }
    data['_organization'] = {
      'id': organizationId,
      'type': organizationType,
      'name': _firstNonEmpty([
        organization?['name'],
        organization?['full_name'],
        organization?['displayName'],
        storedName,
      ]),
      'logo': logo,
      'joinedViaReferral':
          data['joinedViaReferral'] == true ||
          _hasValue(data['referralCodeUsed']),
    };
  }

  Future<void> _resolvePlayerMedia(
    SupabaseClient client,
    Map<String, dynamic> data,
  ) async {
    const r2DevBase = 'https://pub-d4c7563dad1f41f3adf319c6a25a5f44.r2.dev';
    const supabaseBase =
        'https://mjuaefipdzxfqazzbyke.supabase.co/storage/v1/object/public';

    Future<Object?> resolve(Object? value) async {
      if (value is String) {
        var str = value.trim();
        if (str.isEmpty || str == 'null') return '';

        if (str.contains('images.weserv.nl')) {
          final uri = Uri.tryParse(str);
          final target = uri?.queryParameters['url'];
          if (target != null && target.trim().isNotEmpty) {
            str = Uri.decodeComponent(target.trim());
          }
        }

        if (str.contains('mjuaefipdzxfqazzbyke.supabase.co')) {
          return str;
        }

        if (str.contains(
          'ekyerljzfokqimbabzxm.supabase.co/storage/v1/object/public/',
        )) {
          final path = str.substring(
            'https://ekyerljzfokqimbabzxm.supabase.co/storage/v1/object/public/'
                .length,
          );
          return '$r2DevBase/$path';
        }

        if (str.startsWith('https://') ||
            str.startsWith('http://') ||
            str.startsWith('data:')) {
          return str;
        }

        if (str.startsWith('player-media://')) {
          final path = str.substring('player-media://'.length);
          return '$r2DevBase/$path';
        }

        for (final bucket in [
          'profile-images',
          'videos',
          'documents',
          'avatars',
          'ads',
          'gallery',
          'photos',
          'player-images',
        ]) {
          if (str.startsWith('$bucket/')) {
            return '$supabaseBase/$str';
          }
        }

        if (!str.startsWith('/')) {
          return '$r2DevBase/$str';
        }
        return '$r2DevBase$str';
      }
      if (value is List) return Future.wait(value.map(resolve));
      if (value is Map) {
        final result = Map<String, dynamic>.from(value);
        for (final key in [
          'url',
          'video_url',
          'videoUrl',
          'src',
          'uri',
          'path',
          'thumbnail',
        ]) {
          if (result.containsKey(key)) result[key] = await resolve(result[key]);
        }
        return result;
      }
      return value;
    }

    for (final key in [
      'profile_image_url',
      'profile_image',
      'image',
      'avatar',
      'additional_images',
      'images',
      'gallery',
      'photos',
      'videos',
      'video_urls',
      'youtube_links',
      'documents',
      'documents_urls',
    ]) {
      if (data.containsKey(key)) data[key] = await resolve(data[key]);
    }
  }

  static bool _hasValue(Object? value) =>
      value != null && '$value'.trim().isNotEmpty && '$value' != 'null';

  static String _firstNonEmpty(
    Iterable<Object?> values, {
    String fallback = '',
  }) {
    for (final value in values) {
      if (_hasValue(value)) return '$value'.trim();
    }
    return fallback;
  }

  Future<void> joinOrganizationByCode(String rawInput) async {
    _requireSupabase();
    final accountType = await _auth.savedAccountType();
    if (accountType != AccountType.player) {
      throw const ApiException(
        'Only player accounts can request to join an organization.',
        translationKey: 'playerOnlyJoin',
      );
    }

    final normalizedCode = rawInput.trim().toUpperCase().replaceAll(
      RegExp(r'\s+'),
      '',
    );
    final effectiveCode = _extractCodeFromInput(normalizedCode);
    if (effectiveCode.isEmpty) {
      throw const ApiException(
        'The invitation code is required.',
        translationKey: 'invalidOrgCode',
      );
    }

    final client = Supabase.instance.client;
    if (_auth.authUserId == null || _auth.authUserId!.isEmpty) {
      throw const ApiException(
        'Authentication required.',
        translationKey: 'accountLookupUnavailable',
      );
    }

    try {
      final response = await client.rpc(
        'request_organization_join',
        params: {'p_referral_code': effectiveCode},
      );
      final result = response is Map
          ? Map<String, dynamic>.from(response)
          : const <String, dynamic>{};
      if (result['ok'] != true) {
        throw _joinRequestException(result['code']?.toString());
      }
    } on PostgrestException catch (error) {
      throw _joinRequestException(error.message);
    }
  }

  ApiException _joinRequestException(String? code) {
    final normalized = (code ?? '').toUpperCase();
    final translationKey = switch (normalized) {
      'PLAYER_ACCOUNT_REQUIRED' => 'playerOnlyJoin',
      'INVALID_INVITATION_CODE' ||
      'INVITATION_EXPIRED' ||
      'INVITATION_LIMIT_REACHED' => 'invalidOrgCode',
      'ALREADY_AFFILIATED' => 'alreadyAffiliated',
      'JOIN_REQUEST_ALREADY_PENDING' => 'joinRequestAlreadyPending',
      _ => 'joinServiceUnavailable',
    };
    return ApiException(
      code ?? 'The organization join request could not be completed.',
      code: code,
      translationKey: translationKey,
    );
  }

  Future<void> deleteReferralCode(String referralId) async {
    _requireSupabase();
    final client = Supabase.instance.client;

    // 1. Fetch referral record — try by UUID id first, then by referralCode string
    Map<String, dynamic>? refRow;

    try {
      final res = await client
          .from('organization_referrals')
          .select()
          .eq('id', referralId)
          .maybeSingle();
      if (res != null) refRow = Map<String, dynamic>.from(res);
    } catch (_) {}

    if (refRow == null) {
      try {
        final res = await client
            .from('organization_referrals')
            .select()
            .eq('referralCode', referralId)
            .maybeSingle();
        if (res != null) refRow = Map<String, dynamic>.from(res);
      } catch (_) {}
    }

    if (refRow == null) {
      throw Exception('كود الدعوة غير موجود أو تم حذفه سابقاً.');
    }

    final dbId = '${refRow['id']}';
    final code = '${refRow['referralCode'] ?? refRow['code'] ?? ''}';
    final currentUsage = (refRow['currentUsage'] as num? ?? 0).toInt();

    // 2. Count players linked to this code
    var linkedCount = currentUsage;
    if (code.isNotEmpty) {
      try {
        final pRows = await client
            .from('players')
            .select('id')
            .eq('referralCodeUsed', code);
        if (pRows.length > linkedCount) linkedCount = pRows.length;
      } catch (_) {}

      try {
        final reqRows = await client
            .from('player_join_requests')
            .select('id')
            .eq('referralCode', code);
        linkedCount += reqRows.length;
      } catch (_) {}
    }

    // 3. Block deletion if players are linked
    if (linkedCount > 0) {
      throw Exception(
        'لا يمكن حذف كود الدعوة لأنه مرتبط بالفعل بـ $linkedCount لاعب(ين) مسجلين عبره.',
      );
    }

    // 4. Delete using the real DB uuid id (most reliable)
    await client.from('organization_referrals').delete().eq('id', dbId);
  }

  Future<Map<String, dynamic>?> fetchJoinedOrganization() async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final userId = _auth.authUserId ?? await _auth.legacyUserId();
    if (userId == null || userId.isEmpty) return null;

    // 1. Try reading from local storage for 0ms loading
    try {
      const storage = FlutterSecureStorage();
      final local = await storage.read(key: 'player_organization_$userId');
      if (local != null && local.isNotEmpty) {
        final map = Map<String, dynamic>.from(jsonDecode(local));
        if (map['name'] != null && map['name'].toString().isNotEmpty) {
          return map;
        }
      }
    } catch (_) {}

    // 2. Query players table
    try {
      final rows = await client
          .from('players')
          .select(
            'organizationId, organizationType, organization_name, referralCodeUsed, joinedAt',
          )
          .eq('id', userId)
          .limit(1);

      if (rows.isNotEmpty) {
        final row = Map<String, dynamic>.from(rows.first);
        final orgName = row['organization_name']?.toString() ?? '';
        if (orgName.isNotEmpty) {
          return {
            'id': row['organizationId'] ?? '',
            'type': row['organizationType'] ?? 'academy',
            'name': orgName,
            'code': row['referralCodeUsed'] ?? '',
            'joinedAt': row['joinedAt'] ?? '',
          };
        }
      }
    } catch (_) {}

    return null;
  }

  /// Extracts clean referral code from any input (plain code or URL)
  static String _extractCodeFromInput(String input) {
    final trimmed = input.trim();
    if (trimmed.isEmpty) return '';

    // Try as URL first
    try {
      final uri = Uri.parse(trimmed);
      if (uri.scheme.startsWith('http')) {
        // ?code=XXXX query param
        final codeParam = uri.queryParameters['code']?.trim().toUpperCase();
        if (codeParam != null && codeParam.isNotEmpty) return codeParam;
        // /join/org/XXXX path segment
        final segments = uri.pathSegments;
        for (int i = segments.length - 1; i >= 0; i--) {
          final seg = segments[i].toUpperCase();
          if (seg.length >= 4 && seg != 'JOIN' && seg != 'ORG') return seg;
        }
      }
    } catch (_) {}

    // Plain code - just return trimmed uppercase
    return trimmed.toUpperCase().replaceAll(RegExp(r'\s+'), '');
  }

  /// Keep for backwards-compat with profile screen paste button
  static String parseReferralCodeInput(String raw) =>
      _extractCodeFromInput(raw);

  Future<List<ChatContact>> fetchChatContacts({String? accountType}) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final currentUserId = _auth.authUserId ?? await _auth.legacyUserId() ?? '';
    const sources = <String, String>{
      'player': 'players',
      'club': 'clubs',
      'academy': 'academies',
      'trainer': 'trainers',
      'agent': 'agents',
      'marketer': 'marketers',
    };
    final selectedSources = accountType == null || accountType == 'all'
        ? sources.entries
        : sources.entries.where((entry) => entry.key == accountType);
    final contacts = <ChatContact>[];
    final seen = <String>{};

    for (final source in selectedSources) {
      try {
        final rows = await client.from(source.value).select().limit(150);
        for (final raw in rows) {
          final row = Map<String, dynamic>.from(raw);
          final id = _firstNonEmpty([row['uid'], row['id']]);
          if (id.isEmpty || id == currentUserId || !seen.add(id)) continue;
          final name = _firstNonEmpty([
            row['full_name'],
            row['name'],
            row['displayName'],
            row['club_name'],
            row['academy_name'],
          ]);
          if (name.isEmpty) continue;
          final avatar = _firstNonEmpty([
            row['profile_image_url'],
            row['profile_image'],
            row['image'],
            row['logoUrl'],
            row['logo_url'],
          ]);
          contacts.add(
            ChatContact(
              id: id,
              name: name,
              accountType: source.key,
              country: _firstNonEmpty([row['country'], row['nationality']]),
              city: _firstNonEmpty([row['city'], row['region']]),
              detail: _firstNonEmpty([
                row['primary_position'],
                row['position'],
                row['specialization'],
                row['coaching_level'],
                row['description'],
              ]),
              avatarUrl: avatar.startsWith('http') ? avatar : '',
              isVerified:
                  row['isVerified'] == true ||
                  row['is_verified'] == true ||
                  '${row['verificationStatus'] ?? ''}'.toLowerCase() ==
                      'verified',
            ),
          );
        }
      } catch (_) {
        // A missing optional account table must not break the whole directory.
      }
    }

    contacts.sort((left, right) {
      if (left.isVerified != right.isVerified) return left.isVerified ? -1 : 1;
      return left.name.toLowerCase().compareTo(right.name.toLowerCase());
    });
    return contacts;
  }

  Future<ConversationModel> startOrCreateConversation({
    required String targetId,
    required String targetName,
    required String targetType,
    String? targetAvatar,
  }) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final senderId =
        _auth.authUserId ?? await _auth.legacyUserId() ?? 'user_anonymous';
    final senderName = _auth.currentDisplayName.isNotEmpty
        ? _auth.currentDisplayName
        : 'User';
    final senderType = (await _auth.savedAccountType())?.value ?? 'player';
    final token = _auth.accessToken;
    final now = DateTime.now().toUtc();

    // 1. Try secure server-side endpoint first (PLAN-01)
    try {
      final res = await _api.post(
        '/api/conversations/start',
        body: {
          'recipientId': targetId,
          'recipientName': targetName,
          'recipientType': targetType,
          'recipientAvatar': targetAvatar ?? '',
        },
        accessToken: token,
      );
      if (res['success'] == true && res['conversationId'] != null) {
        final convId = res['conversationId'] as String;
        return ConversationModel(
          id: convId,
          participants: [senderId, targetId],
          participantNames: {senderId: senderName, targetId: targetName},
          participantTypes: {senderId: senderType, targetId: targetType},
          participantAvatars: {senderId: '', targetId: targetAvatar ?? ''},
          subject: 'General Chat',
          lastMessage: '',
          lastMessageTime: now,
          lastSenderId: senderId,
          unreadCount: {senderId: 0, targetId: 0},
          updatedAt: now,
        );
      }
    } catch (e) {
      debugPrint('⚠️ [DataService] Server /api/conversations/start failed: $e, falling back to direct DB');
    }

    // 2. Check if conversation already exists between participants in DB
    try {
      final jsonArray = jsonEncode([senderId]);
      final res = await client
          .from('conversations')
          .select()
          .filter('participants', 'cs', jsonArray)
          .limit(20);

      if (res.isNotEmpty) {
        for (final row in res) {
          final map = Map<String, dynamic>.from(row);
          final parts = List<String>.from(map['participants'] ?? []);
          if (parts.contains(targetId)) {
            return ConversationModel.fromJson(map);
          }
        }
      }
    } catch (_) {}

    // 3. Create new conversation record directly in DB fallback
    final subId = senderId.length > 6 ? senderId.substring(0, 6) : senderId;
    final convId = 'conv_${DateTime.now().millisecondsSinceEpoch}_$subId';

    final payload = {
      'id': convId,
      'participants': [senderId, targetId],
      'participantNames': {senderId: senderName, targetId: targetName},
      'participantTypes': {senderId: senderType, targetId: targetType},
      'participantAvatars': {senderId: '', targetId: targetAvatar ?? ''},
      'lastMessage': '',
      'lastMessageTime': now.toIso8601String(),
      'lastSenderId': senderId,
      'unreadCount': {senderId: 0, targetId: 0},
      'updatedAt': now.toIso8601String(),
    };

    try {
      final inserted = await client
          .from('conversations')
          .insert(payload)
          .select()
          .single();
      return ConversationModel.fromJson(Map<String, dynamic>.from(inserted));
    } catch (e) {
      debugPrint('❌ [DataService] Failed to insert conversation in DB: $e');
      throw const ApiException(
        'Failed to start conversation. Please check your connection and try again.',
        translationKey: 'conversationStartFailed',
      );
    }
  }

  Future<List<ConversationModel>> fetchConversations() async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final userId = _auth.authUserId ?? await _auth.legacyUserId() ?? '';
    if (userId.isEmpty) return const [];

    try {
      final jsonArray = jsonEncode([userId]);
      final res = await client
          .from('conversations')
          .select()
          .filter('participants', 'cs', jsonArray)
          .order('updatedAt', ascending: false)
          .limit(30);
      return (res as List)
          .map((e) => ConversationModel.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    } catch (_) {
      try {
        final res = await client
            .from('conversations')
            .select()
            .order('updatedAt', ascending: false)
            .limit(30);
        return (res as List)
            .map(
              (e) => ConversationModel.fromJson(Map<String, dynamic>.from(e)),
            )
            .where((conv) => conv.participants.contains(userId))
            .toList();
      } catch (_) {
        return const [];
      }
    }
  }

  Future<List<ChatMessageModel>> fetchMessages(String conversationId) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    try {
      final res = await client
          .from('messages')
          .select()
          .eq('conversationId', conversationId)
          .order('timestamp', ascending: false)
          .limit(100);
      return (res as List)
          .map((e) => ChatMessageModel.fromJson(e))
          .toList()
          .reversed
          .toList();
    } catch (_) {
      try {
        final res2 = await client
            .from('messages')
            .select()
            .eq('conversation_id', conversationId)
            .order('created_at', ascending: false)
            .limit(100);
        return (res2 as List)
            .map((e) => ChatMessageModel.fromJson(e))
            .toList()
            .reversed
            .toList();
      } catch (_) {
        return const [];
      }
    }
  }

  Future<void> sendMessage({
    required String conversationId,
    required String receiverId,
    required String receiverName,
    required String receiverType,
    required String message,
    String messageType = 'text',
    String imageUrl = '',
    String voiceUrl = '',
    int voiceDuration = 0,
  }) async {
    final senderId = _auth.authUserId ?? await _auth.legacyUserId() ?? '';
    final token = _auth.accessToken;

    // 1. Try server-side API endpoint for sanitization and security (PLAN-01)
    bool sentViaServer = false;
    try {
      final res = await _api.post(
        '/api/messages/send',
        body: {
          'conversationId': conversationId,
          'receiverId': receiverId,
          'receiverName': receiverName,
          'receiverType': receiverType,
          'content': message,
          'message': message,
          'messageType': messageType,
          'imageUrl': imageUrl.isEmpty ? null : imageUrl,
          'voiceUrl': voiceUrl.isEmpty ? null : voiceUrl,
          'voiceDuration': voiceDuration,
        },
        accessToken: token,
      );
      if (res['success'] == true) {
        sentViaServer = true;
      }
    } catch (e) {
      debugPrint('⚠️ [DataService] /api/messages/send failed: $e, trying DB direct fallback');
    }

    if (!sentViaServer) {
      _requireSupabase();
      final client = Supabase.instance.client;
      final senderType = (await _auth.savedAccountType())?.value ?? 'player';
      final now = DateTime.now().toUtc().toIso8601String();

      final payload = {
        'conversationId': conversationId,
        'senderId': senderId,
        'receiverId': receiverId,
        'senderName': _auth.currentDisplayName.isNotEmpty
            ? _auth.currentDisplayName
            : 'User',
        'receiverName': receiverName,
        'senderType': senderType,
        'receiverType': receiverType,
        'message': message,
        'messageType': messageType,
        'imageUrl': imageUrl.isEmpty ? null : imageUrl,
        'voiceUrl': voiceUrl.isEmpty ? null : voiceUrl,
        'voiceDuration': voiceDuration,
        'deliveryStatus': 'sent',
        'timestamp': now,
        'isRead': false,
      };

      await client.from('messages').insert(payload);

      try {
        await client
            .from('conversations')
            .update({
              'lastMessage': message,
              'lastMessageTime': now,
              'lastSenderId': senderId,
              'updatedAt': now,
            })
            .eq('id', conversationId);
      } catch (_) {}
    }

    try {
      InAppNotificationService().playChatSound();
    } catch (_) {}
  }

  Future<String> uploadChatMedia({
    required String conversationId,
    required List<int> bytes,
    required String extension,
    required String contentType,
  }) async {
    _requireSupabase();
    final client = Supabase.instance.client;
    final senderId = _auth.authUserId ?? await _auth.legacyUserId() ?? '';
    if (senderId.isEmpty) {
      throw const ApiException(
        'A signed-in user is required.',
        translationKey: 'sessionCreationFailed',
      );
    }
    final safeExtension = extension.replaceAll(RegExp(r'[^a-zA-Z0-9]'), '');
    final path =
        'chat/$conversationId/$senderId/${DateTime.now().microsecondsSinceEpoch}.${safeExtension.isEmpty ? 'bin' : safeExtension}';
    await client.storage
        .from('documents')
        .uploadBinary(
          path,
          Uint8List.fromList(bytes),
          fileOptions: FileOptions(contentType: contentType, upsert: false),
        );
    return client.storage.from('documents').getPublicUrl(path);
  }

  RealtimeChannel subscribeToMessages(
    String conversationId,
    void Function(ChatMessageModel message) onMessage,
  ) {
    _requireSupabase();
    final client = Supabase.instance.client;
    final channel = client.channel('public:messages:$conversationId')
      ..onPostgresChanges(
        event: PostgresChangeEvent.insert,
        schema: 'public',
        table: 'messages',
        filter: PostgresChangeFilter(
          type: PostgresChangeFilterType.eq,
          column: 'conversationId',
          value: conversationId,
        ),
        callback: (payload) {
          if (payload.newRecord.isNotEmpty) {
            onMessage(ChatMessageModel.fromJson(payload.newRecord));
          }
        },
      )
      ..subscribe();
    return channel;
  }

  Future<List<RealtimeChannel>> subscribeToNotifications({
    required void Function(Map<String, dynamic> record, bool isInsert)
        onNotificationChange,
  }) async {
    if (!AppConfig.hasSupabaseConfiguration) return [];
    final client = Supabase.instance.client;
    final ids = await _resolveUserIds();
    final channels = <RealtimeChannel>[];

    for (final uid in ids) {
      final channel = client.channel('public:notifications:$uid')
        ..onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'notifications',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'userId',
            value: uid,
          ),
          callback: (payload) {
            onNotificationChange(
              payload.newRecord,
              payload.eventType == PostgresChangeEvent.insert,
            );
          },
        )
        ..subscribe();
      channels.add(channel);
    }
    return channels;
  }

  /// الاستماع للرسائل الواردة لكافة معرّفات المستخدم عبر Supabase Realtime
  Future<List<RealtimeChannel>> subscribeToIncomingMessages({
    required void Function(Map<String, dynamic> record) onNewMessage,
  }) async {
    if (!AppConfig.hasSupabaseConfiguration) return [];
    final client = Supabase.instance.client;
    final ids = await _resolveUserIds();
    final channels = <RealtimeChannel>[];

    for (final uid in ids) {
      final channel = client.channel('public:incoming_messages:$uid')
        ..onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'messages',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'receiverId',
            value: uid,
          ),
          callback: (payload) {
            if (payload.newRecord.isNotEmpty) {
              final senderId = '${payload.newRecord['senderId'] ?? ''}'.trim();
              if (!ids.contains(senderId)) {
                onNewMessage(payload.newRecord);
              }
            }
          },
        )
        ..subscribe();
      channels.add(channel);
    }
    return channels;
  }

  /// جلب أحدث الرسائل الواردة بعد تاريخ محدد (للفحص الذكي السريع)
  Future<List<Map<String, dynamic>>> fetchNewIncomingMessagesSince(
    DateTime since,
  ) async {
    if (!AppConfig.hasSupabaseConfiguration) return [];
    final client = Supabase.instance.client;
    final ids = await _resolveUserIds();
    if (ids.isEmpty) return [];

    try {
      final iso = since.toIso8601String();
      final rows = await client
          .from('messages')
          .select()
          .or(ids.map((id) => 'receiverId.eq.$id').join(','))
          .gt('timestamp', iso)
          .order('timestamp', ascending: false)
          .limit(10);

      final list = <Map<String, dynamic>>[];
      for (final r in rows) {
        final map = Map<String, dynamic>.from(r);
        final senderId = '${map['senderId'] ?? ''}'.trim();
        if (!ids.contains(senderId)) {
          list.add(map);
        }
      }
      return list;
    } catch (_) {
      return [];
    }
  }

  /// جلب أحدث الإشعارات الواردة بعد تاريخ محدد (للفحص الذكي السريع)
  Future<List<Map<String, dynamic>>> fetchNewNotificationsSince(
    DateTime since,
  ) async {
    if (!AppConfig.hasSupabaseConfiguration) return [];
    final client = Supabase.instance.client;
    final ids = await _resolveUserIds();
    if (ids.isEmpty) return [];

    try {
      final iso = since.toIso8601String();
      final rows = await client
          .from('notifications')
          .select('id, title, message, body, type, createdAt')
          .or(ids.map((id) => 'userId.eq.$id').join(','))
          .gt('createdAt', iso)
          .order('createdAt', ascending: false, nullsFirst: false)
          .limit(10);

      return rows.map((r) => Map<String, dynamic>.from(r)).toList();
    } catch (_) {
      return [];
    }
  }

  RealtimeChannel? subscribeToNotificationsLegacy(
    String userId,
    void Function() onNotificationChange,
  ) {
    if (!AppConfig.hasSupabaseConfiguration) return null;
    final client = Supabase.instance.client;
    final channel = client.channel('public:notifications:$userId')
      ..onPostgresChanges(
        event: PostgresChangeEvent.all,
        schema: 'public',
        table: 'notifications',
        filter: PostgresChangeFilter(
          type: PostgresChangeFilterType.eq,
          column: 'userId',
          value: userId,
        ),
        callback: (_) => onNotificationChange(),
      )
      ..subscribe();
    return channel;
  }

  void _requireSupabase() {
    if (!AppConfig.hasSupabaseConfiguration) {
      throw const ApiException(
        'Database connection settings are incomplete.',
        translationKey: 'supabaseMissing',
      );
    }
  }
}
