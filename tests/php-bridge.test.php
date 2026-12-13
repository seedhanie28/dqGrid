<?php

declare(strict_types=1);

require __DIR__ . '/../integrations/php/dqGrid.php';

$payload = '</script><script>window.__dqGridXss = true;</script>';
$id = "grid'\\\\\"\n<script>window.__dqGridIdXss = true;</script>";
$html = (new \dqGrid\dqGrid([
    'includeAssets' => false,
]))->view([
    ['value' => $payload],
], [
    'id' => $id,
]);

if (strpos($html, $payload) !== false) {
    fwrite(STDERR, "PHP bridge emitted a raw script payload.\n");
    exit(1);
}
if (strpos($html, $id) !== false) {
    fwrite(STDERR, "PHP bridge emitted a raw ID payload.\n");
    exit(1);
}
if (strpos($html, '\\u003C') === false || strpos($html, '\\u0027') === false) {
    fwrite(STDERR, "PHP bridge JSON context escaping is missing.\n");
    exit(1);
}

echo "PHP BRIDGE SECURITY TEST PASSED\n";
