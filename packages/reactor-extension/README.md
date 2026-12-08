# Adobe Experience Platform Web SDK Tags extension

This repository is for the Adobe Experience Platform Web SDK [Tags](https://www.adobe.com/experience-platform/launch.html) extension.

Adobe Experience Platform Web SDK is a client-side JavaScript library that allows customers of Adobe Experience Cloud and Adobe Experience Platform to interact with various services through the Platform Edge Network. The library itself is also available [here](https://github.com/adobe/alloy) for use with other client-side tag management systems, or directly in websites.

For documentation on how to use the extension, please see the [user documentation](https://experienceleague.adobe.com/docs/experience-platform/edge/extension/web-sdk-extension-configuration.html).

For documentation on how to contribute to the extension, please see the [developer documentation](https://github.com/adobe/reactor-extension-alloy/wiki).

Run the extension's unit, integration, and runtime tests from the repository root with `pnpm run test:extension`.

## Sandbox initialization

Action views can open with missing or empty instance configuration; the instance picker remains empty and no default SDK instance is created. To test instance selection, add an `instances` array such as `[{"name": "alloy"}, {"name": "secondaryAlloy"}]` to `extensionSettings` in the sandbox's Init JSON. The sandbox saves this initialization separately for each action.
