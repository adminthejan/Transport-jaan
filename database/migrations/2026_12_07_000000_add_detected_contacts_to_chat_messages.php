<?php

use App\Support\ChatContactDetector;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chat_messages', function (Blueprint $table) {
            // {"links": [], "phones": [], "locations": []}; null when nothing was shared.
            $table->json('detected')->nullable()->after('body');
        });

        // Scan the client <-> vendor messages sent before tracking existed.
        DB::table('chat_messages')
            ->whereIn('conversation_id', DB::table('chat_conversations')->where('type', 'vendor')->select('id'))
            ->orderBy('id')
            ->chunkById(500, function ($messages) {
                foreach ($messages as $message) {
                    if ($found = ChatContactDetector::detect((string) $message->body)) {
                        DB::table('chat_messages')->where('id', $message->id)->update(['detected' => json_encode($found)]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('chat_messages', fn (Blueprint $table) => $table->dropColumn('detected'));
    }
};
