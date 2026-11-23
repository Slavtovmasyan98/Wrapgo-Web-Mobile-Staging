# 🚀 WrapGo Google Play Upload - Полная инструкция

## Статус сборки

✅ **Сборка успешно запущена в облаке EAS!**

**Build ID:** a81eb9cb-2078-41d6-b147-9cd4d1539a05  
**Dashboard:** https://expo.dev/accounts/azngload/projects/wrapgo_application/builds

---

## Шаг 1: Мониторинг сборки (текущий этап)

### Опция A: Через веб-интерфейс
1. Перейдите на https://expo.dev/dashboard
2. Выберите проект **wrapgo_application**
3. На странице **Builds** найдите последнюю сборку
4. Смотрите прогресс в реальном времени

### Опция B: Через CLI
```bash
cd E:\Disk\ F\wrapgo_application
npx eas-cli build:list --platform android
```

**Время сборки:** Обычно 10-20 минут

---

## Шаг 2: Скачивание AAB файла

Когда сборка завершится:

1. Перейдите в **EAS Dashboard**
2. Нажмите на завершённую сборку
3. Скачайте файл `wrapgo_application-1.0.0.aab`
4. Сохраните его в безопасное место

**Размер файла:** Обычно 50-100 MB

---

## Шаг 3: Загрузка в Google Play Console

### 3.1 Создание приложения в Google Play (если ещё нет)

1. Откройте https://play.google.com/console/
2. Нажмите **Create app**
3. Заполните информацию:
   - **App name:** WrapGo
   - **Default language:** English
   - **App or game:** App
   - **Free or Paid:** Free
4. Нажмите **Create app**

### 3.2 Загрузка AAB

1. На левой панели выберите **Release** → **Production**
2. Нажмите **Create new release**
3. В разделе **App bundle** нажмите **Upload** и выберите `.aab` файл
4. Дождитесь загрузки (обычно 1-2 минуты)

---

## Шаг 4: Заполнение информации о приложении

### Store Listing (обязательно)

1. **App title:** WrapGo
2. **Short description:**
   ```
   Driver-friendly wrap advertising app for vehicle owners
   ```

3. **Full description:**
   ```
   WrapGo helps vehicle owners monetize their cars through wrap advertising.
   
   Features:
   - Real-time earnings tracking
   - Automatic location tracking
   - Easy wrap booking and management
   - Seamless payment system
   - 24/7 customer support
   
   Join thousands of drivers earning with WrapGo!
   ```

4. **Screenshots** (добавьте минимум 2 из папки `assets/`)
   - Размер: 1080x1920 px (или 1440x2560 px)
   - Формат: PNG или JPG
   - Максимум 8 скриншотов

5. **Feature graphic:**
   - Размер: 1024x500 px
   - Загрузите иконку приложения

6. **App icon:**
   - Используется из `assets/icon.png`

---

## Шаг 5: Контентная оценка

1. На левой панели выберите **Content rating**
2. Заполните опросник Google Play
3. Получите рейтинг (обычно: 3+)

---

## Шаг 6: Политика конфиденциальности

1. На левой панели выберите **Policies**
2. Загрузите/укажите URL политики конфиденциальности

**Пример**: https://wrapgo.app/privacy

---

## Шаг 7: Информация о целевой аудитории

1. **Target Audience:**
   - Выберите возрастные группы (например, 18+)

2. **Restricted content:**
   - Не должно быть ограничиваемого контента

---

## Шаг 8: Данные о разработчике

1. На левой панели выберите **Setup** → **App identity**
2. Заполните:
   - **Developer name:** Your Company/Name
   - **Developer email:** your-email@wrapgo.app
   - **Website:** https://wrapgo.app (опционально)
   - **Phone:** +1-xxx-xxx-xxxx

---

## Шаг 9: Подтверждение и отправка на рецензию

1. Перейдите в **Review**
2. Проверьте все данные:
   - ✓ Загружен AAB файл
   - ✓ Заполнена Store Listing
   - ✓ Загружены скриншоты
   - ✓ Указана политика конфиденциальности
   - ✓ Заполнена информация о разработчике

3. Нажмите **Send for review**
4. Согласитесь с правилами Google Play
5. Нажмите **Review and send to production**

---

## Время рецензии

- **Обычно:** 1-3 дня
- **Иногда:** До недели (если требуются уточнения)
- **Email уведомление:** На указанный адрес разработчика

---

## Последующие обновления

Для каждого обновления версии:

### 1. Увеличьте версию в `app.json`:
```json
{
  "version": "1.0.1",
  "android": {
    "versionCode": 3
  }
}
```

### 2. Соберите новую версию:
```bash
npx eas-cli build --platform android --profile production
```

### 3. Загрузите в Google Play Console:
- **Release** → **Production**
- **Create new release**
- Загрузите новый `.aab` файл
- Нажмите **Review and send to production**

---

## 🆘 Troubleshooting

### Ошибка при загрузке AAB
- **Решение:** Убедитесь что AAB подписан (обычно подписывается автоматически)
- Скачайте новый AAB из EAS Dashboard

### "Invalid Version Code"
- **Решение:** Увеличьте `versionCode` в `app.json` на 1
- Не используйте то же значение дважды

### Приложение отклонено
- **Почта:** Google отправит причину отклонения
- **Действие:** Исправьте проблему в коде или конфигурации
- **Пересобирайте:** Соберите новую версию и загрузите снова

### App crashes при запуске
- Убедитесь что Supabase credentials правильные в `.env`
- Проверьте RLS полисей в Supabase
- Переберите журналы ошибок в Google Play Console

---

## 📞 Полезные ссылки

- **EAS Dashboard:** https://expo.dev/dashboard
- **Google Play Console:** https://play.google.com/console/
- **EAS Build Docs:** https://docs.expo.dev/build/
- **Google Play Docs:** https://support.google.com/googleplay/android-developer/

---

## ✅ Контрольный список перед публикацией

- [ ] Сборка завершена успешно
- [ ] AAB файл скачан
- [ ] AAB загружен в Google Play Console
- [ ] Store Listing заполнен полностью
- [ ] Добавлены минимум 2 скриншота
- [ ] Политика конфиденциальности указана
- [ ] Информация о разработчике корректна
- [ ] Контентная оценка завершена
- [ ] Версия и versionCode увеличены
- [ ] Приложение готово к отправке

---

**Last Updated:** 2026-11-22  
**WrapGo Version:** 1.0.0  
**Package ID:** com.wrapgo.app
