<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\UploadPhotoRequest;
use App\Models\Resident;
use App\Services\AvatarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ResidentPhotoController extends Controller
{
    public function __construct(private readonly AvatarService $avatarService) {}

    public function upload(UploadPhotoRequest $request, Resident $resident): JsonResponse
    {
        $this->authorize('update', $resident);

        $filename = $this->avatarService->store($request->file('photo'));

        $oldFilename = $resident->photo_url;

        $resident->photo_url = $filename;
        $resident->save();

        if ($oldFilename && $oldFilename !== $filename) {
            $this->avatarService->delete($oldFilename);
        }

        RecordModified::dispatch(Resident::class, $resident->id, $resident->id, $request->user()->id, 'photo');

        return response()->json([
            'message' => 'Foto atualizada com sucesso.',
            'photo_url' => $this->avatarService->url($filename),
        ]);
    }

    public function delete(Request $request, Resident $resident): JsonResponse
    {
        $this->authorize('update', $resident);

        $oldFilename = $resident->photo_url;

        $resident->photo_url = null;
        $resident->save();

        $this->avatarService->delete($oldFilename);

        RecordModified::dispatch(Resident::class, $resident->id, $resident->id, $request->user()->id, 'photo');

        return response()->json([
            'message' => 'Foto removida com sucesso.',
            'photo_url' => null,
        ]);
    }
}
