import '../l10n/locale_controller.dart';
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../core/app_config.dart';

class ApiException implements Exception {
  const ApiException(
    this.message, {
    this.statusCode,
    this.translationKey,
    this.code,
    this.serverMessage,
  });

  final String message;
  final int? statusCode;
  final String? translationKey;
  final String? code;
  final String? serverMessage;

  @override
  String toString() => serverMessage ?? message;
}

class ApiClient {
  ApiClient({http.Client? httpClient}) : _http = httpClient ?? http.Client();

  final http.Client _http;

  Uri _uri(String path, [Map<String, String>? query]) {
    final base = AppConfig.apiBaseUrl.replaceFirst(RegExp(r'/$'), '');
    return Uri.parse('$base$path').replace(queryParameters: query);
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? query,
    String? accessToken,
  }) async {
    return _request(
      () => _http.get(_uri(path, query), headers: _headers(accessToken)),
      const Duration(seconds: 25),
      _decode,
    );
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    String? accessToken,
    Duration? timeout,
  }) async {
    return _request(
      () => _http.post(
        _uri(path),
        headers: _headers(accessToken),
        body: jsonEncode(body ?? const <String, dynamic>{}),
      ),
      timeout ?? const Duration(seconds: 45),
      _decode,
    );
  }

  Future<Uint8List> postAudio(
    String path, {
    required Map<String, dynamic> body,
    required String? accessToken,
  }) {
    return _request(
      () => _http.post(
        _uri(path),
        headers: {..._headers(accessToken), HttpHeaders.acceptHeader: 'audio/wav'},
        body: jsonEncode(body),
      ),
      const Duration(seconds: 65),
      (response) {
        if (response.statusCode == 200 &&
            response.headers['content-type']?.startsWith('audio/wav') == true &&
            response.bodyBytes.isNotEmpty) {
          return response.bodyBytes;
        }
        if (response.statusCode >= 400) _decode(response);
        throw const ApiException('Could not read the audio response.');
      },
    );
  }

  Future<T> _request<T>(
    Future<http.Response> Function() send,
    Duration timeout,
    T Function(http.Response) decode,
  ) async {
    try {
      return decode(await send().timeout(timeout));
    } on ApiException {
      rethrow;
    } on TimeoutException {
      throw const ApiException(
        'The request timed out.',
        translationKey: 'requestTimeout',
      );
    } on SocketException {
      throw const ApiException(
        'The network is unavailable.',
        translationKey: 'connectionError',
      );
    } on http.ClientException {
      throw const ApiException(
        'The request could not reach the server.',
        translationKey: 'connectionError',
      );
    } catch (_) {
      throw const ApiException(
        'The request failed.',
        translationKey: 'connectionError',
      );
    }
  }

  Map<String, String> _headers(String? token) {
    final languageCode = LocaleController.instance.locale.languageCode;
    return {
      HttpHeaders.contentTypeHeader: 'application/json',
      HttpHeaders.acceptHeader: 'application/json',
      'x-app-locale': languageCode,
      'x-client-platform': 'mobile',
      if (token != null && token.isNotEmpty)
        HttpHeaders.authorizationHeader: 'Bearer $token',
    };
  }

  Map<String, dynamic> _decode(http.Response response) {
    final Object? decoded;
    try {
      decoded = jsonDecode(utf8.decode(response.bodyBytes));
    } catch (_) {
      throw ApiException(
        'Could not read the server response.',
        statusCode: response.statusCode,
        translationKey: 'serverReadError',
      );
    }
    final payload = decoded is Map
        ? Map<String, dynamic>.from(decoded)
        : <String, dynamic>{'data': decoded};
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final code = payload['code']?.toString();
      final serverMsg = payload['message']?.toString() ?? payload['error']?.toString();
      throw ApiException(
        serverMsg ?? 'A connection error occurred',
        statusCode: response.statusCode,
        code: code,
        serverMessage: serverMsg,
        translationKey: _errorTranslationKey(response.statusCode, code),
      );
    }
    return payload;
  }

  String _errorTranslationKey(int statusCode, String? code) {
    return switch (code) {
      'ACCOUNT_NOT_FOUND' => 'accountNotFoundRegisterFirst',
      'ACCOUNT_ALREADY_EXISTS' => 'accountAlreadyExistsLogin',
      'ACCOUNT_TYPE_MISMATCH' => 'accountTypeMismatch',
      'ACCOUNT_LOOKUP_UNAVAILABLE' => 'accountLookupUnavailable',
      'INVALID_OTP' || 'OTP_INVALID' || 'OTP_EXPIRED' => 'invalidOtp',
      'OTP_STORAGE_FAILED' => 'otpRequestPreparationFailed',
      'OTP_DELIVERY_NOT_CONFIGURED' => 'otpDeliveryNotConfigured',
      'OTP_TEMPLATE_REJECTED' => 'otpTemplateRejected',
      'OTP_DELIVERY_FAILED' => 'otpDeliveryFailed',
      'OTP_CHANNEL_UNAVAILABLE' => 'otpDeliveryFailed',
      'NISR_NOT_CONFIGURED' => 'nisrNotConfigured',
      'NISR_PROFILE_UNAVAILABLE' => 'nisrProfileUnavailable',
      'NISR_PARENTAL_CONSENT_REQUIRED' => 'nisrParentalConsentRequired',
      'NISR_UPSTREAM_UNAVAILABLE' => 'nisrUpstreamUnavailable',
      'NISR_RATE_LIMITED' => 'nisrRateLimited',
      'NISR_EMPTY_REQUEST' ||
      'NISR_AUDIO_TOO_LARGE' ||
      'NISR_INVALID_AUDIO' => 'nisrInvalidRequest',
      _ when statusCode == 429 => 'tooManyRequests',
      _ when statusCode >= 500 => 'serviceUnavailable',
      _ => 'requestFailed',
    };
  }
}
