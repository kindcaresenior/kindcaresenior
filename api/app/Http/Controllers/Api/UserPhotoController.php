<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\UploadPhotoRequest;
use App\Models\User;
use App\Services\AvatarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserPhotoController extends Controller
{
    public function __construct(private readonly AvatarService $avatarService) {}

    public function upload(UploadPhotoRequest $request, User $user): JsonResponse
    {
        $this->authorize('update', $user);

        $filename = $this->avatarService->store($request->file('photo'));

        $oldFilename = $user->photo_url;

        $user->photo_url = $filename;
        $user->save();

        if ($oldFilename && $oldFilename !== $filename) {
            $this->avatarService->delete($oldFilename);
        }

        RecordModified::dispatch(User::class, $user->id, null, $request->user()->id, 'photo');

        return response()->json([
            'message' => 'Photo updated successfully.',
            'photo_url' => $this->avatarService->url($filename),
        ]);
    }

    public function delete(Request $request, User $user): JsonResponse
    {
        $this->authorize('update', $user);

        $oldFilename = $user->photo_url;

        $user->photo_url = null;
        $user->save();

        $this->avatarService->delete($oldFilename);

        RecordModified::dispatch(User::class, $user->id, null, $request->user()->id, 'photo');

        return response()->json([
            'message' => 'Photo removed successfully.',
            'photo_url' => null,
        ]);
    }
}
