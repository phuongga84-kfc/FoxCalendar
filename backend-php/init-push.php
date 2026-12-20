<?php
if (PHP_SAPI !== "cli") {
    exit(1);
}
require __DIR__ . "/vendor/autoload.php";
$path = __DIR__ . "/push-config.php";
if (is_file($path)) {
    exit();
}
umask(0077);
$keys = Minishlink\WebPush\VAPID::createVapidKeys() + [
    "subject" => "https://calendar.foxlabs.id.vn/",
];
$handle = fopen($path, "x");
if (!$handle) {
    exit(1);
}
fwrite($handle, "<?php\nreturn " . var_export($keys, true) . ";\n");
fclose($handle);
