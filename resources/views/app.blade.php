<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#0F766E" />
        <title>WashNote — GALIROSO WASH POS</title>
        @vite(['resources/css/app.css', 'resources/js/app.js'])
    </head>
    <body class="bg-app-bg text-ink antialiased selection:bg-primary-soft selection:text-ink">
        <div id="app" class="min-h-screen">
            <div class="flex min-h-screen items-center justify-center p-6">
                <div class="w-full max-w-xs space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-center shadow-xs">
                    <div class="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                    <p class="text-sm font-medium text-ink-muted">Memuat WashNote POS...</p>
                </div>
            </div>
        </div>
    </body>
</html>
