<?php

namespace App\Support;

/** Finds links, phone numbers and locations shared in a chat message. */
class ChatContactDetector
{
    private const MAP_LINK = '~(maps\.app\.goo\.gl|goo\.gl/maps|google\.[a-z.]+/maps|maps\.google\.|maps\.apple\.com|waze\.com|openstreetmap\.org)~i';

    private const LINK = '~(?<![@\w.])(?:https?://[^\s<>"]+|www\.[^\s<>"]+|(?:[a-z0-9-]+\.)+(?:com|lk|net|org|io|me|co|info|app|ly|gl|biz|xyz)(?![a-z0-9-])(?:/[^\s<>"]*)?)~i';

    private const COORDINATES = '~-?\d{1,2}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}~';

    private const ADDRESS = '~(?:\bNo\.?\s*)?\b\d{1,5}[A-Za-z]?(?:/\d+)?\s*,?\s+(?:[A-Za-z.\']+\s+){0,4}(?:Road|Rd|Street|Mawatha|Mw|Lane|Avenue|Ave|Place)\b\.?(?:\s*,\s*[A-Za-z ]+)?~i';

    private const PHONE = '~(?<![\w-])\+?\(?\d[\d\s().-]{7,}\d(?![\w-])~';

    /** @return array{links: string[], phones: string[], locations: string[]}|null */
    public static function detect(string $body): ?array
    {
        $found = ['links' => [], 'phones' => [], 'locations' => []];

        // Each match is blanked out so one string isn't reported twice
        // (digits inside a URL or coordinates are not a phone number).
        $take = function (string $pattern, callable $record) use (&$body) {
            $body = preg_replace_callback($pattern, function ($m) use ($record) {
                return $record(rtrim($m[0], '.,;:!?) ')) === false ? $m[0] : ' | ';
            }, $body) ?? $body;
        };

        $take(self::LINK, function ($v) use (&$found) {
            $found[preg_match(self::MAP_LINK, $v) ? 'locations' : 'links'][] = $v;
        });
        $take(self::COORDINATES, function ($v) use (&$found) {
            $found['locations'][] = $v;
        });
        $take(self::ADDRESS, function ($v) use (&$found) {
            $found['locations'][] = $v;
        });
        $take(self::PHONE, function ($v) use (&$found) {
            $digits = strlen(preg_replace('/\D/', '', $v));
            if ($digits < 9 || $digits > 15) {
                return false;
            }
            $found['phones'][] = trim($v);
        });

        return array_filter($found) ? array_map(fn ($list) => array_values(array_unique($list)), $found) : null;
    }
}
