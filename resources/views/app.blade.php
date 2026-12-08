<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#0F766E" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/images/washnote-logo.png" />
        <title>WashNote — GALIROSO WASH POS</title>
        @vite(['resources/css/app.css', 'resources/js/app.js'])
    </head>
    <body class="bg-app-bg text-ink antialiased selection:bg-primary-soft selection:text-ink">
        <div id="app" class="min-h-screen">
            <div class="flex min-h-screen items-center justify-center p-6">
                <div class="w-full max-w-xs space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-center shadow-xs">
                    <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-white p-2 shadow-xs">
                        <img src="/images/washnote-logo.png" alt="Logo WashNote" width="40" height="40" class="h-full w-full object-contain" />
                    </div>
                    <div class="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                    <p class="text-sm font-medium text-ink-muted">Memuat WashNote POS...</p>
                </div>
            </div>
        </div>
    </body>
</html>
