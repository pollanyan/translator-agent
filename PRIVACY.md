# Privacy Policy — XiangYi · Page Turner AI Bilingual Translator

Last updated: 2026-12-23

This privacy policy describes how XiangYi · Page Turner (the "extension") handles data.
The extension is open source at https://github.com/pollanyan/translator-agent.

## What Data We Collect

The extension does **not** collect analytics, telemetry, browsing history, personally identifiable information, or user activity logs.

To provide translation, the extension processes the text of the webpage or selected text **only when you explicitly start a translation** (toolbar button, right-click menu, selection popup, or hover translation), and sends that text to the translation service you choose in order to receive a translation.

If you configure a custom AI model, the API key you enter is stored locally in your browser and sent only to the provider endpoint you configured, solely to authenticate your translation requests.

## How Data Is Stored

All settings, language preferences, custom AI model configurations, and glossaries are stored locally in your browser using `chrome.storage.local`. No account is required and no data is synced to our servers (we operate no servers).

## Third-Party Services

Translation requests are sent to the service you select in the extension:

- Google Translate (free built-in service)
- Microsoft Translator (free built-in service)
- Any custom AI model provider you explicitly configure (for example OpenAI, Claude, Gemini, DeepSeek, or a custom OpenAI-compatible endpoint)
- Youdao Public Dictionary (`dict.youdao.com`), used only to enrich word definitions, US/UK phonetic transcriptions, and pronunciation audio when you use selection dictionary translation or read a word aloud. Only the selected word is sent; if Youdao is unavailable, pronunciation falls back to your browser's built-in local speech synthesis.

The text you ask to translate is handled by that provider under its own privacy policy. The extension does not send translation requests to any service you have not selected.

## Data Sharing

We do not sell, rent, or share user data with third parties. Data is only transmitted to the translation provider you selected to fulfill a translation request.

## Data Retention and Deletion

We retain no data on our side. Translation results are displayed in your browser and removed when you restore the original text, navigate away, or close the tab. You can delete your locally stored settings and API keys at any time through your browser's extension data controls or by uninstalling the extension.

## Permissions

The extension requests `<all_urls>` host access because it can translate any webpage you choose. Access is used only to read the page text you ask to translate and to display the translated text in place. It does not record your browsing history.

## Changes to This Policy

If this policy changes, we will update this page and the extension version. Continued use of the updated extension constitutes acceptance of the revised policy.

## Contact

For privacy questions, please open an issue at https://github.com/pollanyan/translator-agent/issues.
