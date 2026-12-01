<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Smalot\PdfParser\Parser;

class PdfTextExtractorService
{
    /**
     * Stores an uploaded chapter PDF/TXT file and extracts clean chapter text.
     *
     * @return array{stored_path: string, original_name: string, extracted_text: string, page_count: int}
     */
    public function storeAndExtract(UploadedFile $file): array
    {
        $originalName = $file->getClientOriginalName();
        $ext = Str::lower($file->getClientOriginalExtension() ?: 'pdf');
        $safeName = now()->format('Ymd_His').'_'.Str::random(6).'_'.Str::slug(pathinfo($originalName, PATHINFO_FILENAME)).'.'.$ext;

        $targetDir = public_path('uploaded-pdfs');
        if (! File::exists($targetDir)) {
            File::makeDirectory($targetDir, 0755, true);
        }

        $file->move($targetDir, $safeName);
        $fullPath = $targetDir.DIRECTORY_SEPARATOR.$safeName;
        $publicUrl = '/uploaded-pdfs/'.$safeName;

        $extractedText = '';
        $pageCount = 1;

        if ($ext === 'pdf' && class_exists(Parser::class)) {
            try {
                $parser = new Parser;
                $pdf = $parser->parseFile($fullPath);
                $pages = $pdf->getPages();
                $pageCount = max(1, count($pages));
                $chunks = [];
                foreach ($pages as $page) {
                    $pageText = trim((string) $page->getText());
                    if ($pageText !== '') {
                        $chunks[] = $pageText;
                    }
                }
                $extractedText = trim(implode("\n\n", $chunks));
            } catch (\Throwable) {
                $extractedText = '';
            }
        } elseif (in_array($ext, ['txt', 'md'], true)) {
            $extractedText = trim((string) File::get($fullPath));
        }

        // Clean up excessive weird whitespace while preserving paragraph breaks
        if ($extractedText !== '') {
            $extractedText = preg_replace("/\r\n|\r/", "\n", $extractedText) ?? $extractedText;
            $extractedText = preg_replace("/[ \t]+/", ' ', $extractedText) ?? $extractedText;
            $extractedText = preg_replace("/\n{3,}/", "\n\n", $extractedText) ?? $extractedText;
        }

        return [
            'stored_path' => $publicUrl,
            'original_name' => $originalName,
            'extracted_text' => trim($extractedText),
            'page_count' => $pageCount,
        ];
    }
}
