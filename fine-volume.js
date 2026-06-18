// @ts-check

//  ========================================================================
//  Spicetify Extension: FineVolume
//  Description: Re-scales the volume slider to allow precise adjustments 
//               in lower ranges using a custom volume curve.
//  Author: pasazhir23
//  ========================================================================

(async function FineVolumePlugin() {
    while (!Spicetify?.Player?.getVolume || !Spicetify?.Player?.setVolume) {
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log("%c[FineVolume] Extension successfully initialized!", "color: #a020f0; font-weight: bold; font-size: 14px;");

    // === COLOR CONFIGURATION ===
    const COLOR_START  = '#ffffff'; // Start color of the track gradient (low volume)
    const COLOR_END    = '#4a154b'; // End color of the track gradient (high volume)
    const COLOR_EMPTY  = '#282828'; // Background color for the unselected track area
    const COLOR_TEXT_STAGE2 = '#9370DB'; // Percentage label color when exceeding the split point

    // === VOLUME CURVE CONFIGURATION ===
    // The actual Spotify volume percentage (0-100) where the fine-tuning stage ends.
    const PERCENT_STAGE = 60; 

    // The visual split point on the slider track (0-100) where the scale transforms.
    const SLIDER_SPLIT_POINT = 50; 

    // Convert percentage to decimal format required by Spicetify API
    const stageVolumeLimit = PERCENT_STAGE / 100;

    // Inject custom CSS styles for the clean minimalist thumb and input alignment
    if (!document.getElementById('fine-volume-styles')) {
        const style = document.createElement('style');
        style.id = 'fine-volume-styles';
        style.innerHTML = `
            #custom-fine-volume {
                width: 200px !important;
                height: 6px;
                border-radius: 3px;
                appearance: none;
                outline: none;
                cursor: pointer;
                box-sizing: border-box; 
                padding: 0;
                margin: 0;
            }
            /* Webkit slider thumb styling (Spotify Chromium engine) */
            #custom-fine-volume::-webkit-slider-thumb {
                appearance: none;
                width: 12px;
                height: 12px;
                border-radius: 50%;
                background: #ffffff !important;
                box-shadow: 0 2px 4px rgba(0,0,0,0.5);
                cursor: pointer;
                transition: transform 0.1s ease;
            }
            /* Smooth scaling effect on hover */
            #custom-fine-volume:hover::-webkit-slider-thumb {
                transform: scale(1.2);
            }
        `;
        document.head.appendChild(style);
    }

    // Mathematical mapping: Slider Value (0-100) -> Spotify Volume (0.0-1.0)
    function sliderToVolume(sliderVal) {
        if (sliderVal <= SLIDER_SPLIT_POINT) {
            return (sliderVal / SLIDER_SPLIT_POINT) * stageVolumeLimit;
        } else {
            const remainingSlider = 100 - SLIDER_SPLIT_POINT;
            const remainingVolume = 1.0 - stageVolumeLimit;
            return stageVolumeLimit + ((sliderVal - SLIDER_SPLIT_POINT) / remainingSlider) * remainingVolume;
        }
    }

    // Mathematical mapping: Spotify Volume (0.0-1.0) -> Slider Value (0-100)
    function volumeToSlider(vol) {
        if (vol <= stageVolumeLimit) {
            return (vol / stageVolumeLimit) * SLIDER_SPLIT_POINT;
        } else {
            const remainingSlider = 100 - SLIDER_SPLIT_POINT;
            const remainingVolume = 1.0 - stageVolumeLimit;
            return SLIDER_SPLIT_POINT + ((vol - stageVolumeLimit) / remainingVolume) * remainingSlider;
        }
    }

    function injectCustomSlider() {
        const volumeContainer = document.querySelector('.volume-bar') || 
                                document.querySelector('[data-testid="volume-bar"]') ||
                                document.querySelector('.main-connectBar-volumeBar');
                                
        if (!volumeContainer || document.getElementById('custom-fine-volume')) return;

        // Hide native slider elements and prevent them from intercepting scroll actions
        const nativeSlider = volumeContainer.querySelector('div[role="slider"]') || 
                             volumeContainer.querySelector('.playback-bar') ||
                             volumeContainer.querySelector('div[class*="progress-bar"]');
        if (nativeSlider) {
            nativeSlider.style.display = 'none';
            nativeSlider.addEventListener('wheel', (e) => {
                e.stopPropagation();
                e.preventDefault();
            }, { passive: false });
        }

        const wrapper = document.createElement('div');
        wrapper.id = 'fine-volume-wrapper';
        wrapper.style.cssText = `
            display: flex;
            flex-direction: column;
            align-items: center;
            position: relative;
            padding: 4px 0;
        `;

        const percentLabel = document.createElement('div');
        percentLabel.id = 'fine-volume-label';
        percentLabel.style.cssText = `
            font-size: 11px;
            color: #b3b3b3;
            font-weight: bold;
            margin-bottom: 5px;
            font-family: var(--font-family, sans-serif);
            transition: color 0.2s ease;
        `;

        const customSlider = document.createElement('input');
        customSlider.id = 'custom-fine-volume';
        customSlider.type = 'range';
        customSlider.min = '0';
        customSlider.max = '100';
        customSlider.step = '0.1';
        
        customSlider.value = volumeToSlider(Spicetify.Player.getVolume());

        // Update the track gradient background and label text dynamically
        function updateSliderView(sliderVal) {
            const realVolumePercent = Math.round(sliderToVolume(sliderVal) * 100);
            percentLabel.innerText = `${realVolumePercent}%`;

            if (sliderVal <= SLIDER_SPLIT_POINT) {
                percentLabel.style.color = COLOR_START;
            } else {
                percentLabel.style.color = COLOR_TEXT_STAGE2;
            }

            customSlider.style.background = `linear-gradient(to right, ${COLOR_START} 0%, ${COLOR_END} ${sliderVal}%, ${COLOR_EMPTY} ${sliderVal}%, ${COLOR_EMPTY} 100%)`;
        }

        updateSliderView(parseFloat(customSlider.value));

        customSlider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            updateSliderView(val);
            Spicetify.Player.setVolume(sliderToVolume(val));
        });

        // Intercept mouse wheel scrolling on the custom slider area
        wrapper.addEventListener('wheel', (e) => {
            e.preventDefault();
            e.stopPropagation();

            let currentSliderVal = parseFloat(customSlider.value);
            const step = e.deltaY < 0 ? 2 : -2; 
            let newSliderVal = Math.min(100, Math.max(0, currentSliderVal + step));

            customSlider.value = newSliderVal;
            updateSliderView(newSliderVal);
            Spicetify.Player.setVolume(sliderToVolume(newSliderVal));
        }, { passive: false });

        wrapper.appendChild(percentLabel);
        wrapper.appendChild(customSlider);
        volumeContainer.appendChild(wrapper);

        // Sync custom slider state if volume changes externally (e.g., media keys, system level)
        Spicetify.Player.addEventListener('volumechange', () => {
            const updatedVol = Spicetify.Player.getVolume();
            const sliderVal = volumeToSlider(updatedVol);
            customSlider.value = sliderVal;
            updateSliderView(sliderVal);
        });
    }

    // Monitor DOM mutations to re-inject the slider if Spotify re-renders the player UI
    const observer = new MutationObserver(() => injectCustomSlider());
    observer.observe(document.body, { childList: true, subtree: true });
    
    injectCustomSlider();
})();
