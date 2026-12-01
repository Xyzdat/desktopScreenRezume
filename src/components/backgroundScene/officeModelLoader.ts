import { FileLoader, LoaderUtils } from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

const MODEL_CACHE_NAME = "portfolio-office-model";

async function openModelCache() {
  try {
    return await globalThis.caches?.open(MODEL_CACHE_NAME);
  } catch {
    return undefined;
  }
}

export class OfficeModelLoader extends GLTFLoader {
  override load(
    url: string,
    onLoad: (model: GLTF) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    if (import.meta.env.DEV) {
      super.load(url, onLoad, onProgress, onError);
      return;
    }

    void this.loadVersion(url, onProgress).then(onLoad, onError ?? console.error);
  }

  private async loadVersion(url: string, onProgress?: (event: ProgressEvent) => void) {
    const modelUrl = new URL(url, document.baseURI).href;
    const resourcePath = LoaderUtils.extractUrlBase(modelUrl);
    const cache = await openModelCache();
    const cachedResponse = await cache?.match(modelUrl).catch(() => undefined);

    if (cachedResponse) {
      try {
        return await this.parseAsync(await cachedResponse.arrayBuffer(), resourcePath);
      } catch {
        await cache?.delete(modelUrl).catch(() => undefined);
      }
    }

    const fileLoader = new FileLoader<ArrayBuffer>(this.manager).setResponseType("arraybuffer");
    const data = await fileLoader.loadAsync(modelUrl, onProgress);
    const model = await this.parseAsync(data, resourcePath);

    if (cache) {
      try {
        await cache.put(modelUrl, new Response(data));
        const oldVersions = (await cache.keys()).filter((request) => request.url !== modelUrl);
        await Promise.all(oldVersions.map((request) => cache.delete(request)));
      } catch {
        // Модель уже готова к отрисовке, даже если браузер ограничил хранилище.
      }
    }

    return model;
  }
}
