/* eslint-disable no-restricted-globals */
import { pipeline, env, RawImage } from '@xenova/transformers';

// Setup environment for Web Worker
env.allowLocalModels = false;

let upscalerPipeline = null;

self.addEventListener('message', async (event) => {
    const { action, payload } = event.data;

    if (action === 'init') {
        try {
            self.postMessage({ status: 'loading' });
            
            // Load the model
            upscalerPipeline = await pipeline('image-to-image', 'Xenova/swin2SR-classical-sr-x2-64', {
                quantized: true,
                progress_callback: (progress) => {
                    self.postMessage({ status: 'progress', progress });
                }
            });
            
            self.postMessage({ status: 'ready' });
        } catch (error) {
            console.error("Worker Error:", error);
            self.postMessage({ status: 'error', error: error.message });
        }
    } else if (action === 'upscale') {
        if (!upscalerPipeline) {
            self.postMessage({ status: 'error', error: 'Pipeline not initialized' });
            return;
        }

        try {
            self.postMessage({ status: 'processing' });
            
            const { data, width, height } = payload;
        
            let rgbData = new Uint8Array(width * height * 3);
            for (let i = 0; i < width * height; i++) {
                rgbData[i * 3] = data[i * 4];         // R
                rgbData[i * 3 + 1] = data[i * 4 + 1]; // G
                rgbData[i * 3 + 2] = data[i * 4 + 2]; // B
            }
            
            const rawImage = new RawImage(rgbData, width, height, 3);

           
            const output = await upscalerPipeline(rawImage);
            
           
            self.postMessage({ 
                status: 'complete', 
                result: {
                    data: output.data,
                    width: output.width,
                    height: output.height,
                    channels: output.channels
                } 
            });
        } catch (error) {
            console.error("Worker Execution Error:", error);
            self.postMessage({ status: 'error', error: error.message });
        }
    }
});
