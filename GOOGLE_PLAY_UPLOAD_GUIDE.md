# Google Play Upload Guide for WrapGo

## Шаг 1: Информация о сборке

**App Name:** WrapGo  
**Package ID:** com.wrapgo.app  
**Version:** 1.0.0  
**Version Code:** 2  

## Шаг 2: Получение AAB файла

Файл AAB (Android App Bundle) был собран через EAS Build и автоматически подписан.

**Расположение загрузки:**
- Перейдите в [EAS Dashboard](https://expo.dev/dashboard)
- Выберите проект `wrapgo_application`
- На странице "Builds" найдите последнюю сборку для Android
- Нажмите на неё и скачайте файл `.aab`

## Шаг 3: Загрузка в Google Play Console

1. Откройте [Google Play Console](https://play.google.com/console/)
2. Выберите приложение WrapGo или создайте новое
3. На левой панели выберите **Release** → **Production**
4. Нажмите **Create new release**
5. Загрузите `.aab` файл в раздел **App bundle** или **APK**
6. Заполните:
   - Release notes
   - Информацию о конфиденциальности
   - Правила исполь зования
   - Скриншоты приложения
   - Описание и короткое описание
   - Иконка приложения
   - Категория
   - Контактная информация

## Шаг 4: Проверка и публикация

1. Проверьте все данные в **Review**
2. Нажмите **Send to review** или **Schedule release**
3. Google Play проверит приложение (обычно 1-3 дня)

## Шаг 5: Последующие обновления

Для каждого обновления:

1. Увеличьте `versionCode` в `app.json`:
```json
"android": {
  "versionCode": 3  // увеличьте на 1
}
```

2. Измените версию в `app.json`:
```json
"version": "1.0.1"
```

3. Соберите новую версию:
```bash
npx eas-cli build --platform android --profile production
```

4. Загрузите новый AAB в Google Play Console

## Требования перед публикацией

- [ ] Иконка приложения 512x512px
- [ ] Скриншоты (минимум 2 для телефонов, 7-8 рекомендуется)
- [ ] Описание приложения
- [ ] Политика конфиденциальности (URL)
- [ ] Email поддержки
- [ ] Website (опционально)
- [ ] Категория приложения

## EAS Build Профили

**Production** (для Google Play):
- buildType: `app-bundle` (AAB для Google Play)
- distribution: `store`
- Автоматическая подпись ключом Expo

**Preview** (для тестирования):
- distribution: `internal`
- Прямая загрузка на девайсы

## Справочная информация

- **EAS Documentation:** https://docs.expo.dev/build/setup/
- **Google Play Console:** https://play.google.com/console/
- **App Signing:** Expo автоматически подписывает приложение своим ключом
- **Package ID:** com.wrapgo.app (нельзя менять после публикации)
