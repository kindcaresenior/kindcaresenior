<?php

namespace App\Services\Reports;

use DateTimeInterface;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Dependency-free CSV exporter for reports (TASK-312).
 *
 * Conventions required by the module: semicolon delimiter, UTF-8 BOM (so Excel
 * opens accented text correctly), "\n" line breaks, English headers/values (the
 * API is English-only) and ISO 8601 dates with dot decimals.
 */
class CsvReportExporter
{
    private const BOM = "\xEF\xBB\xBF";

    /**
     * @param  array<int, string>  $columns  English header cells, in row order
     * @param  iterable<int, array<int, mixed>>  $rows  Already ordered to match $columns
     * @param  list<string>  $decimalColumns  Columns that can emit canonical decimal strings as numeric cells
     */
    public function download(string $slug, string $date, array $columns, iterable $rows, array $decimalColumns = []): StreamedResponse
    {
        $filename = sprintf('%s-%s.csv', $slug, $date);

        $decimalIndexes = array_keys(array_intersect($columns, $decimalColumns));

        return response()->streamDownload(function () use ($columns, $rows, $decimalIndexes): void {
            $stream = fopen('php://output', 'w');

            fwrite($stream, self::BOM);
            $this->writeRow($stream, $columns);

            foreach ($rows as $row) {
                $cells = array_map($this->format(...), $row);
                foreach ($decimalIndexes as $index) {
                    $value = $row[$index];
                    if (is_string($value) && preg_match('/^-?[0-9]+\.[0-9]{2}$/D', $value)) {
                        $cells[$index] = $value;
                    }
                }
                $this->writeRow($stream, $cells);
            }

            fclose($stream);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @param  resource  $stream  @param  array<int, string>  $cells */
    private function writeRow($stream, array $cells): void
    {
        fputcsv($stream, $cells, ';', '"', '', "\n");
    }

    private function format(mixed $value): string
    {
        if (is_string($value)) {
            return preg_match('/^(?:[\x09\x0a\x0d]|[\x00-\x20]*[=+@-])/', $value) ? "'".$value : $value;
        }

        if ($value === null) {
            return '';
        }

        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }

        if ($value instanceof DateTimeInterface) {
            return $value->format('Y-m-d\TH:i:sP');
        }

        if (is_float($value)) {
            // Locale-independent (PHP 8+): always a dot decimal separator.
            return (string) $value;
        }

        if (is_scalar($value)) {
            return (string) $value;
        }

        return json_encode($value, JSON_UNESCAPED_UNICODE) ?: '';
    }
}
