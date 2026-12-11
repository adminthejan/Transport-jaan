<?php

namespace Tests\Unit;

use App\Support\ChatContactDetector;
use PHPUnit\Framework\TestCase;

class ChatContactDetectorTest extends TestCase
{
    public function test_it_finds_links_phones_and_locations(): void
    {
        $found = ChatContactDetector::detect(
            'Call 077 123 4567 or +94771234568. See www.example.com/pay and https://maps.app.goo.gl/abc123. '
            . 'Meet at No. 12, Galle Road, Colombo or 6.92710, 79.86120'
        );

        $this->assertSame(['www.example.com/pay'], $found['links']);
        $this->assertSame(['077 123 4567', '+94771234568'], $found['phones']);
        $this->assertContains('https://maps.app.goo.gl/abc123', $found['locations']);
        $this->assertContains('6.92710, 79.86120', $found['locations']);
        $this->assertCount(3, $found['locations']);
    }

    public function test_ordinary_messages_are_not_flagged(): void
    {
        foreach (['Pickup on 2026-12-07 at 10.30', 'Total is LKR 12,500.00', 'Ref CR-6K4OTKOD is ready', 'ok.thanks'] as $body) {
            $this->assertNull(ChatContactDetector::detect($body), $body);
        }
    }
}
