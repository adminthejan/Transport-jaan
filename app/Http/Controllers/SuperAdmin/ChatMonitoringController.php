<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\ChatConversation;
use App\Models\ChatMessage;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Client <-> vendor messages in which a link, phone number or location was shared. */
class ChatMonitoringController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'sender' => ['nullable', 'in:vendor,client'],
            'kind' => ['nullable', 'in:links,phones,locations'],
            'vendor' => ['nullable', 'integer'],
        ]);

        $flagged = ChatMessage::query()->whereNotNull('detected');

        $messages = (clone $flagged)
            ->with(['conversation.client:id,name', 'conversation.vendor.vendorProfile', 'sender:id,name'])
            ->when($filters['sender'] ?? null, fn ($q, $side) => $q->where('sender_side', $side))
            ->when($filters['kind'] ?? null, fn ($q, $kind) => $q->whereJsonLength("detected->{$kind}", '>', 0))
            ->when($filters['vendor'] ?? null, fn ($q, $id) => $q->whereHas('conversation', fn ($c) => $c->where('vendor_id', $id)))
            ->latest('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (ChatMessage $m) => [
                'id' => $m->id,
                'body' => $m->body,
                'detected' => $m->detected,
                'side' => $m->sender_side,
                'sender' => $m->sender?->name,
                'client' => $m->conversation?->client?->name,
                'vendor' => $this->vendorName($m->conversation?->vendor),
                'about' => $m->conversation?->context_label,
                'at' => $m->created_at?->toIso8601String(),
            ]);

        $vendors = User::query()
            ->with('vendorProfile')
            ->whereIn('id', ChatConversation::query()
                ->whereIn('id', (clone $flagged)->select('conversation_id'))
                ->select('vendor_id'))
            ->get()
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $this->vendorName($u)])
            ->sortBy('name')
            ->values();

        return Inertia::render('Web/home/SuperAdmin/ChatMonitoring', [
            'messages' => $messages,
            'vendors' => $vendors,
            'filters' => (object) $filters,
        ]);
    }

    private function vendorName(?User $vendor): string
    {
        return $vendor?->vendorProfile?->company_name ?: ($vendor?->name ?: 'Unknown');
    }
}
