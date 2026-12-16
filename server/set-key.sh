#!/bin/zsh
# Запитує ключ Gemini (на екрані його не видно) і зберігає у server/.dev.vars на цьому Mac, для локальної перевірки.
#   set-key.sh talk — безкоштовний, для розмов;  set-key.sh draw — платний, для малюнків
# У Git файл не потрапляє. Нічого не публікує.
cd "${0:A:h}" || exit 1
case "$1" in
  talk) name=GEMINI_KEY; what="БЕЗКОШТОВНИЙ ключ (для розмов)" ;;
  draw) name=GEMINI_KEY_DRAW; what="ПЛАТНИЙ ключ (для малюнків)" ;;
  *) echo "Вкажіть talk або draw"; exit 1 ;;
esac
while true; do
  read -rs "k?Вставте $what і натисніть Enter: " || exit 1; echo
  k="${k//[[:space:]]/}"
  if [[ ${#k} -lt 30 || ! "$k" =~ '^[A-Za-z0-9._-]+$' ]]; then echo "Це не схоже на ключ. Скопіюйте його ще раз."; continue; fi
  if [[ -f .dev.vars ]] && grep -v "^$name=" .dev.vars | grep -qF "=$k"; then echo "Цей ключ уже збережено для іншого. Потрібен ключ з іншого проєкту."; continue; fi
  code=$(print -r -- "x-goog-api-key: $k" | curl -s -o /dev/null -w '%{http_code}' -H @- 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1')
  [[ $code == 200 ]] && break
  echo "Google не прийняв ключ (відповідь $code). Якщо його щойно створено, зачекайте хвилину й вставте ще раз."
done
umask 077
{ [[ -f .dev.vars ]] && grep -v "^$name=" .dev.vars; print -r -- "$name=$k"; } > .dev.vars.new && mv .dev.vars.new .dev.vars
echo "Готово: ключ працює і збережений лише на цьому Mac."
