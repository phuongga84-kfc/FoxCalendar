<?php
require __DIR__ . "/../vendor/autoload.php";
require __DIR__ . "/../store.php";
require __DIR__ . "/../delivery.php";
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\Psr7\Response;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use Minishlink\WebPush\VAPID;
$history = [];
$stack = HandlerStack::create(
    new MockHandler([new Response(201), new Response(410)]),
);
$stack->push(Middleware::history($history));
$client = pushClient(["handler" => $stack]);
$sub = [
    "endpoint" => "https://fcm.googleapis.com/fcm/send/test",
    "keys" => [
        "p256dh" => VAPID::createVapidKeys()["publicKey"],
        "auth" => rtrim(
            strtr(base64_encode(random_bytes(16)), "+/", "-_"),
            "=",
        ),
    ],
    "contentEncoding" => "aes128gcm",
];
check(sendPush($client, $sub)->isSuccess());
check(sendPush($client, $sub)->isSubscriptionExpired());
$request = $history[0]["request"];
check($request->getHeaderLine("Content-Encoding") === "aes128gcm");
check(str_starts_with($request->getHeaderLine("Authorization"), "vapid "));
check($request->getBody()->getSize() > 100);
echo "Web Push mock passed\n";
