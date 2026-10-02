<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\UploadPhotoRequest;
use App\Models\Employee;
use App\Services\AvatarService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmployeePhotoController extends Controller
{
    public function __construct(private readonly AvatarService $avatarService) {}

    public function upload(UploadPhotoRequest $request, Employee $employee): JsonResponse
    {
        $this->authorize('update', $employee);

        $filename = $this->avatarService->store($request->file('photo'));

        $oldFilename = $employee->photo_url;

        $employee->photo_url = $filename;
        $employee->save();

        if ($oldFilename && $oldFilename !== $filename) {
            $this->avatarService->delete($oldFilename);
        }

        RecordModified::dispatch(Employee::class, $employee->id, null, $request->user()->id, 'photo');

        return response()->json([
            'message' => 'Photo updated successfully.',
            'photo_url' => $this->avatarService->url($filename),
        ]);
    }

    public function delete(Request $request, Employee $employee): JsonResponse
    {
        $this->authorize('update', $employee);

        $oldFilename = $employee->photo_url;

        $employee->photo_url = null;
        $employee->save();

        $this->avatarService->delete($oldFilename);

        RecordModified::dispatch(Employee::class, $employee->id, null, $request->user()->id, 'photo');

        return response()->json([
            'message' => 'Photo removed successfully.',
            'photo_url' => null,
        ]);
    }
}
