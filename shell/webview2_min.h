// Interfaces COM mínimas do WebView2 (v0.16.3): só os métodos que
// o shell usa, na ordem EXATA das vtables do WebView2.h oficial
// (SDK Microsoft.Web.WebView2 1.0.4443.33, conferido método a
// método) — os não usados viram espaços reservados. Evita
// vendorizar o cabeçalho oficial de 3 MB. O runtime é o do
// Windows (Evergreen); nada de Chromium embutido. Quem cria o
// ambiente é o WebView2Loader.dll oficial (redistribuível do
// SDK), embutido no .exe e extraído p/ %LOCALAPPDATA% na
// abertura — ver webview2_loader.inc.
#pragma once
#include <windows.h>
#include <unknwn.h>

struct EventRegistrationTokenWV2 { __int64 value; };

struct ICoreWebView2Environment;
struct ICoreWebView2Controller;
struct ICoreWebView2;
struct ICoreWebView2Settings;
struct ICoreWebView2NewWindowRequestedEventArgs;

struct ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler
    : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(
        HRESULT errorCode, ICoreWebView2Environment* env) = 0;
};
struct ICoreWebView2CreateCoreWebView2ControllerCompletedHandler
    : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(
        HRESULT errorCode, ICoreWebView2Controller* controller) = 0;
};
struct ICoreWebView2ContainsFullScreenElementChangedEventHandler
    : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(
        ICoreWebView2* sender, IUnknown* args) = 0;
};
struct ICoreWebView2NewWindowRequestedEventHandler
    : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(
        ICoreWebView2* sender,
        ICoreWebView2NewWindowRequestedEventArgs* args) = 0;
};

struct ICoreWebView2Environment : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE CreateCoreWebView2Controller(
        HWND parentWindow,
        ICoreWebView2CreateCoreWebView2ControllerCompletedHandler*
            handler) = 0;
    // CreateWebResourceResponse, get_BrowserVersionString,
    // add/remove_NewBrowserVersionAvailable: não usados.
    virtual HRESULT STDMETHODCALLTYPE reservado1() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado2() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado3() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado4() = 0;
};

struct ICoreWebView2Controller : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_IsVisible(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_IsVisible(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_Bounds(RECT*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_Bounds(RECT) = 0;
    // ZoomFactor (get/put/add/remove), SetBoundsAndZoomFactor,
    // MoveFocus, MoveFocusRequested, GotFocus, LostFocus,
    // AcceleratorKeyPressed (add/remove), ParentWindow (get/put),
    // NotifyParentWindowPositionChanged: não usados.
    virtual HRESULT STDMETHODCALLTYPE reservado1() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado2() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado3() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado4() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado5() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado6() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado7() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado8() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado9() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado10() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado11() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado12() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado13() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado14() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado15() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado16() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado17() = 0;
    virtual HRESULT STDMETHODCALLTYPE Close() = 0;
    virtual HRESULT STDMETHODCALLTYPE get_CoreWebView2(
        ICoreWebView2**) = 0;
};

struct ICoreWebView2Settings : public IUnknown {
    // IsScriptEnabled, IsWebMessageEnabled,
    // AreDefaultScriptDialogsEnabled (get/put de cada): padrão.
    virtual HRESULT STDMETHODCALLTYPE reservado1() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado2() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado3() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado4() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado5() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado6() = 0;
    virtual HRESULT STDMETHODCALLTYPE get_IsStatusBarEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_IsStatusBarEnabled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_AreDevToolsEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_AreDevToolsEnabled(BOOL) = 0;
    // AreDefaultContextMenusEnabled, AreHostObjectsAllowed,
    // IsZoomControlEnabled, IsBuiltInErrorPageEnabled (get/put):
    // padrão. Depois: Settings2 UserAgent (get/put) e Settings3
    // AreBrowserAcceleratorKeysEnabled (get/put) — a vtable é a
    // mesma objeto, por isso os espaços até lá.
    virtual HRESULT STDMETHODCALLTYPE reservado7() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado8() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado9() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado10() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado11() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado12() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado13() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado14() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado15() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado16() = 0;
    virtual HRESULT STDMETHODCALLTYPE get_AreBrowserAcceleratorKeysEnabled(
        BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_AreBrowserAcceleratorKeysEnabled(
        BOOL) = 0;
};

struct ICoreWebView2NewWindowRequestedEventArgs : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_Uri(LPWSTR*) = 0;
    // put/get_NewWindow: não usados.
    virtual HRESULT STDMETHODCALLTYPE reservado1() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado2() = 0;
    virtual HRESULT STDMETHODCALLTYPE put_Handled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_Handled(BOOL*) = 0;
    // IsUserInitiated, GetDeferral, WindowFeatures: não usados.
    virtual HRESULT STDMETHODCALLTYPE reservado3() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado4() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado5() = 0;
};

struct ICoreWebView2 : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_Settings(
        ICoreWebView2Settings**) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_Source(LPWSTR*) = 0;
    virtual HRESULT STDMETHODCALLTYPE Navigate(LPCWSTR uri) = 0;
    // NavigateToString até Stop (38 métodos): não usados.
    virtual HRESULT STDMETHODCALLTYPE reservado1() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado2() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado3() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado4() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado5() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado6() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado7() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado8() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado9() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado10() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado11() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado12() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado13() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado14() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado15() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado16() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado17() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado18() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado19() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado20() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado21() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado22() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado23() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado24() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado25() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado26() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado27() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado28() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado29() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado30() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado31() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado32() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado33() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado34() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado35() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado36() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado37() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado38() = 0;
    virtual HRESULT STDMETHODCALLTYPE add_NewWindowRequested(
        ICoreWebView2NewWindowRequestedEventHandler* handler,
        EventRegistrationTokenWV2* token) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_NewWindowRequested(
        EventRegistrationTokenWV2 token) = 0;
    // DocumentTitleChanged (add/remove), get_DocumentTitle,
    // AddHostObjectToScript, RemoveHostObjectFromScript e
    // OpenDevToolsWindow: 6 métodos não usados. Contar 5 aqui
    // deslocava add_ContainsFullScreenElementChanged um lugar
    // (caía em OpenDevToolsWindow) e a janela nunca entrava em
    // tela cheia — bug real da v0.16.3 no Windows.
    virtual HRESULT STDMETHODCALLTYPE reservado39() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado40() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado41() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado42() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado43() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado43b() = 0;
    virtual HRESULT STDMETHODCALLTYPE add_ContainsFullScreenElementChanged(
        ICoreWebView2ContainsFullScreenElementChangedEventHandler*
            handler,
        EventRegistrationTokenWV2* token) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_ContainsFullScreenElementChanged(
        EventRegistrationTokenWV2 token) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_ContainsFullScreenElement(
        BOOL*) = 0;
    // WebResourceRequested (add/remove), filtros (add/remove) e
    // WindowCloseRequested (add/remove): resto, 6 métodos.
    virtual HRESULT STDMETHODCALLTYPE reservado44() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado45() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado46() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado47() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado48() = 0;
    virtual HRESULT STDMETHODCALLTYPE reservado49() = 0;
};

// IIDs oficiais (WebView2.h do SDK 1.0.4443.33).
static const IID IID_WV2_EnvironmentCompletedHandler = {
    0x4e8a3389, 0xc9d8, 0x4bd2,
    {0xb6, 0xb5, 0x12, 0x4f, 0xee, 0x6c, 0xc1, 0x4d}};
static const IID IID_WV2_ControllerCompletedHandler = {
    0x6c4819f3, 0xc9b7, 0x4260,
    {0x81, 0x27, 0xc9, 0xf5, 0xbd, 0xe7, 0xf6, 0x8c}};
static const IID IID_WV2_FullScreenChangedHandler = {
    0xe45d98b1, 0xafef, 0x45be,
    {0x8b, 0xaf, 0x6c, 0x77, 0x28, 0x86, 0x7f, 0x73}};
static const IID IID_WV2_NewWindowRequestedHandler = {
    0xd4c185fe, 0xc81c, 0x4989,
    {0x97, 0xaf, 0x2d, 0x3f, 0xa7, 0xab, 0x56, 0x51}};
static const IID IID_WV2_Settings3 = {
    0xfdb5ab74, 0xaf33, 0x4854,
    {0x84, 0xf0, 0x0a, 0x63, 0x1d, 0xeb, 0x5e, 0xba}};

// Assinaturas do WebView2Loader.dll oficial.
typedef HRESULT (STDAPICALLTYPE* PFN_CreateCoreWebView2EnvironmentWithOptions)(
    PCWSTR browserExecutableFolder, PCWSTR userDataFolder,
    IUnknown* environmentOptions,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler* handler);
typedef HRESULT (STDAPICALLTYPE* PFN_GetAvailableCoreWebView2BrowserVersionString)(
    PCWSTR browserExecutableFolder, LPWSTR* versionInfo);
