<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChatMessage extends Model
{
    public const SIDE_CLIENT = 'client';
    public const SIDE_VENDOR = 'vendor';

    protected $fillable = [
        'conversation_id',
        'sender_id',
        'sender_side',
        'body',
        'detected',
        'read_at',
    ];

    protected $casts = [
        'read_at' => 'datetime',
        'detected' => 'array',
    ];

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(ChatConversation::class, 'conversation_id');
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
