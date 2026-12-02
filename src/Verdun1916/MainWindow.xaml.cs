using System.IO;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using Microsoft.Web.WebView2.Core;

namespace Verdun1916;

public partial class MainWindow : Window
{
    private readonly Dictionary<string, string> _resourceMap = new(StringComparer.OrdinalIgnoreCase);
    private readonly string _appDataFolder;
    private readonly string _saveFilePath;
    private bool _isFullscreen;
    private WindowState _prevWindowState = WindowState.Normal;
    private WindowStyle _prevWindowStyle = WindowStyle.SingleBorderWindow;

    public MainWindow()
    {
        InitializeComponent();

        _appDataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Verdun1916");
        Directory.CreateDirectory(_appDataFolder);
        _saveFilePath = Path.Combine(_appDataFolder, "savegame.json");

        BuildEmbeddedResourceMap();
        Loaded += MainWindow_Loaded;
    }

    private void BuildEmbeddedResourceMap()
    {
        var asm = Assembly.GetExecutingAssembly();
        const string prefix = "Verdun1916.wwwroot.";
        foreach (var resName in asm.GetManifestResourceNames())
        {
            if (!resName.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                continue;

            // Example: Verdun1916.wwwroot.assets.bg_menu.png -> assets/bg_menu.png
            var tail = resName.Substring(prefix.Length);
            var normalized = NormalizeResourceTail(tail);
            _resourceMap[normalized] = resName;
        }
    }

    private static string NormalizeResourceTail(string tail)
    {
        if (tail.StartsWith("assets.", StringComparison.OrdinalIgnoreCase))
        {
            return "assets/" + tail.Substring("assets.".Length);
        }
        return tail;
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        try
        {
            var webViewDataDir = Path.Combine(_appDataFolder, "WebView2Data");
            var env = await CoreWebView2Environment.CreateAsync(null, webViewDataDir);
            await GameWebView.EnsureCoreWebView2Async(env);

            var core = GameWebView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;

            core.AddWebResourceRequestedFilter("https://verdun.game/*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += Core_WebResourceRequested;
            core.WebMessageReceived += Core_WebMessageReceived;
            core.NavigationCompleted += (_, _) =>
            {
                LoadingText.Visibility = Visibility.Collapsed;
                GameWebView.Visibility = Visibility.Visible;
            };

            core.Navigate("https://verdun.game/index.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Impossible d'initialiser le moteur graphique WebView2 :\n{ex.Message}",
                "Verdun 1916 — Erreur",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }
    }

    private void Core_WebResourceRequested(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var uri = new Uri(e.Request.Uri);
        var relativePath = uri.AbsolutePath.TrimStart('/');
        if (string.IsNullOrEmpty(relativePath))
            relativePath = "index.html";

        var asm = Assembly.GetExecutingAssembly();
        Stream? stream = null;

        if (_resourceMap.TryGetValue(relativePath, out var manifestName))
        {
            stream = asm.GetManifestResourceStream(manifestName);
        }

        // Fallback to local wwwroot folder during development if needed
        if (stream == null)
        {
            var diskPath = Path.Combine(AppContext.BaseDirectory, "wwwroot", relativePath.Replace('/', Path.DirectorySeparatorChar));
            if (File.Exists(diskPath))
                stream = File.OpenRead(diskPath);
        }

        if (stream == null)
        {
            e.Response = GameWebView.CoreWebView2.Environment.CreateWebResourceResponse(
                Stream.Null, 404, "Not Found", "Content-Type: text/plain");
            return;
        }

        var mime = GetMimeType(relativePath);
        e.Response = GameWebView.CoreWebView2.Environment.CreateWebResourceResponse(
            stream, 200, "OK", $"Content-Type: {mime}; charset=utf-8\r\nCache-Control: no-cache");
    }

    private static string GetMimeType(string path)
    {
        var ext = Path.GetExtension(path).ToLowerInvariant();
        return ext switch
        {
            ".html" => "text/html",
            ".css" => "text/css",
            ".js" => "application/javascript",
            ".json" => "application/json",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".webp" => "image/webp",
            ".svg" => "image/svg+xml",
            ".ico" => "image/x-icon",
            _ => "application/octet-stream"
        };
    }

    private void Core_WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            if (!root.TryGetProperty("action", out var actionProp))
                return;

            var action = actionProp.GetString();
            switch (action)
            {
                case "toggleFullscreen":
                    ToggleFullscreen();
                    break;
                case "quit":
                    Close();
                    break;
                case "saveDisk":
                    if (root.TryGetProperty("payload", out var payload))
                    {
                        File.WriteAllText(_saveFilePath, payload.GetRawText(), Encoding.UTF8);
                    }
                    break;
                case "requestDiskSave":
                    if (File.Exists(_saveFilePath))
                    {
                        var savedJson = File.ReadAllText(_saveFilePath, Encoding.UTF8);
                        var response = JsonSerializer.Serialize(new { type = "diskSaveLoaded", data = savedJson });
                        GameWebView.CoreWebView2.PostWebMessageAsJson(response);
                    }
                    break;
            }
        }
        catch
        {
            // Ignore malformed messages
        }
    }

    private void Window_PreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.F11 || (e.Key == Key.Enter && (Keyboard.Modifiers & ModifierKeys.Alt) == ModifierKeys.Alt))
        {
            ToggleFullscreen();
            e.Handled = true;
        }
    }

    private void ToggleFullscreen()
    {
        if (!_isFullscreen)
        {
            _prevWindowState = WindowState;
            _prevWindowStyle = WindowStyle;
            WindowStyle = WindowStyle.None;
            WindowState = WindowState.Normal; // Ensure proper transition on multi-DPI Windows
            WindowState = WindowState.Maximized;
            _isFullscreen = true;
        }
        else
        {
            WindowStyle = _prevWindowStyle;
            WindowState = _prevWindowState;
            _isFullscreen = false;
        }

        if (GameWebView.CoreWebView2 != null)
        {
            var msg = JsonSerializer.Serialize(new { type = "fullscreenChanged", isFullscreen = _isFullscreen });
            GameWebView.CoreWebView2.PostWebMessageAsJson(msg);
        }
    }
}
