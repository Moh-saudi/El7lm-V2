import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../l10n/locale_controller.dart';

class LanguageSwitcher extends StatelessWidget {
  const LanguageSwitcher({super.key, this.compact = false, this.isDark = false});

  final bool compact;
  final bool isDark;

  static const _languages = [
    (code: 'ar', label: 'العربية', flag: '🇸🇦'),
    (code: 'en', label: 'English', flag: '🇬🇧'),
    (code: 'fr', label: 'Français', flag: '🇫🇷'),
    (code: 'es', label: 'Español', flag: '🇪🇸'),
    (code: 'pt', label: 'Português', flag: '🇵🇹'),
  ];

  @override
  Widget build(BuildContext context) {
    final current = LocaleController.instance.locale.languageCode;
    final currentLang = _languages.firstWhere(
      (language) => language.code == current,
      orElse: () => _languages.first,
    );

    final fgColor = isDark ? Colors.white : const Color(0xFF0F172A);
    final bgColor = isDark
        ? Colors.white.withValues(alpha: 0.14)
        : const Color(0xFF0F172A).withValues(alpha: 0.06);
    final borderColor = isDark
        ? Colors.white.withValues(alpha: 0.22)
        : const Color(0xFF0F172A).withValues(alpha: 0.12);

    return PopupMenuButton<String>(
      tooltip: context.tr('language'),
      initialValue: current,
      onSelected: (code) => LocaleController.instance.setLocale(Locale(code)),
      itemBuilder: (context) => _languages
          .map(
            (language) => PopupMenuItem(
              value: language.code,
              child: Row(
                children: [
                  Text(language.flag, style: const TextStyle(fontSize: 18)),
                  const SizedBox(width: 10),
                  Text(
                    language.label,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    language.code.toUpperCase(),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: Colors.grey.shade500,
                    ),
                  ),
                  const Spacer(),
                  if (language.code == current)
                    const Icon(Icons.check, size: 18),
                ],
              ),
            ),
          )
          .toList(),
      child: Container(
        height: compact ? 36 : 38,
        padding: EdgeInsets.symmetric(horizontal: compact ? 8 : 10),
        margin: const EdgeInsets.symmetric(horizontal: 3),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderColor, width: 0.9),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(currentLang.flag, style: const TextStyle(fontSize: 17)),
            const SizedBox(width: 5),
            Text(
              currentLang.code.toUpperCase(),
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: fgColor,
                letterSpacing: 0.4,
              ),
            ),
            const SizedBox(width: 2),
            Icon(
              Icons.keyboard_arrow_down_rounded,
              size: 16,
              color: fgColor.withValues(alpha: 0.75),
            ),
          ],
        ),
      ),
    );
  }
}
