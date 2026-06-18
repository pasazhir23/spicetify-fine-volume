// ========================================================================
// Spicetify Extension: FineVolume (With Settings UI)
// Description: Re-scales the volume slider for precise lower-range adjustment
//              and provides a fully customizable Settings menu.
// Author: pasazhir
// ========================================================================

(async function FineVolumePlugin() {
    // Ждем загрузки базовых модулей плеера и модального окна
    while (!Spicetify?.Player?.getVolume || !Spicetify?.Player?.setVolume || !Spicetify?.PopupModal || !Spicetify?.Topbar) {
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log("%c[FineVolume] Extension successfully initialized!", "color: #a020f0; font-weight: bold; font-size: 14px;");

    const getSetting = (key, fallback) => localStorage.getItem(`finevolume:${key}`) || fallback;
    const setSetting = (key, value) => {
        localStorage.setItem(`finevolume:${key}`, value);
        applyStylesAndUpdates();
    };

    let config = {};

    function applyStylesAndUpdates() {
        config = {
            colorStart: getSetting('colorStart', '#ffffff'),
            colorEnd: getSetting('colorEnd', '#4a154b'),
            colorEmpty: getSetting('colorEmpty', '#282828'),
            colorTextStage2: getSetting('colorTextStage2', '#9370DB'),
            colorThumbStage2: getSetting('colorThumbStage2', '#9370DB'),
            percentStage: parseInt(getSetting('percentStage', '60')),
            sliderSplitPoint: parseInt(getSetting('sliderSplitPoint', '50')),
            sliderWidth: parseInt(getSetting('sliderWidth', '200')),
            showPercentage: getSetting('showPercentage', 'true') === 'true'
        };

        let style = document.getElementById('fine-volume-styles');
        if (!style) {
            style = document.createElement('style');
            style.id = 'fine-volume-styles';
            document.head.appendChild(style);
        }

        style.innerHTML = `
            #custom-fine-volume {
                width: ${config.sliderWidth}px !important;
                height: 6px;
                border-radius: 3px;
                appearance: none;
                outline: none;
                cursor: pointer;
                box-sizing: border-box; 
                padding: 0;
                margin: 0;
            }
            #custom-fine-volume::-webkit-slider-thumb {
                appearance: none;
                width: 12px;
                height: 12px;
                border-radius: 50%;
                background: #ffffff;
                box-shadow: 0 2px 4px rgba(0,0,0,0.5);
                cursor: pointer;
                transition: transform 0.1s ease, background-color 0.2s ease;
            }
            #custom-fine-volume:hover::-webkit-slider-thumb {
                transform: scale(1.2);
            }
            .fine-volume-stage2-thumb::-webkit-slider-thumb {
                background-color: ${config.colorThumbStage2} !important;
            }
        `;

        const slider = document.getElementById('custom-fine-volume');
        if (slider) {
            triggerSliderUpdate(parseFloat(slider.value));
        }
    }

    function sliderToVolume(sliderVal) {
        const stageVolumeLimit = config.percentStage / 100;
        if (sliderVal <= config.sliderSplitPoint) {
            return (sliderVal / config.sliderSplitPoint) * stageVolumeLimit;
        } else {
            const remainingSlider = 100 - config.sliderSplitPoint;
            const remainingVolume = 1.0 - stageVolumeLimit;
            return stageVolumeLimit + ((sliderVal - config.sliderSplitPoint) / remainingSlider) * remainingVolume;
        }
    }

    function volumeToSlider(vol) {
        const stageVolumeLimit = config.percentStage / 100;
        if (vol <= stageVolumeLimit) {
            return (vol / stageVolumeLimit) * config.sliderSplitPoint;
        } else {
            const remainingSlider = 100 - config.sliderSplitPoint;
            const remainingVolume = 1.0 - stageVolumeLimit;
            return config.sliderSplitPoint + ((vol - stageVolumeLimit) / remainingVolume) * remainingSlider;
        }
    }

    function triggerSliderUpdate(sliderVal) {
        const slider = document.getElementById('custom-fine-volume');
        const label = document.getElementById('fine-volume-label');
        if (!slider || !label) return;

        const realVolumePercent = Math.round(sliderToVolume(sliderVal) * 100);
        
        label.style.display = config.showPercentage ? 'block' : 'none';
        label.innerText = `${realVolumePercent}%`;

        if (sliderVal <= config.sliderSplitPoint) {
            label.style.color = config.colorStart;
            slider.classList.remove('fine-volume-stage2-thumb');
        } else {
            label.style.color = config.colorTextStage2;
            if (!config.showPercentage) {
                slider.classList.add('fine-volume-stage2-thumb');
            } else {
                slider.classList.remove('fine-volume-stage2-thumb');
            }
        }

        slider.style.background = `linear-gradient(to right, ${config.colorStart} 0%, ${config.colorEnd} ${sliderVal}%, ${config.colorEmpty} ${sliderVal}%, ${config.colorEmpty} 100%)`;
    }

    function injectCustomSlider() {
        const volumeContainer = document.querySelector('.volume-bar') || 
                                document.querySelector('[data-testid="volume-bar"]') ||
                                document.querySelector('.main-connectBar-volumeBar');
                                
        if (!volumeContainer || document.getElementById('custom-fine-volume')) return;

        const nativeSlider = volumeContainer.querySelector('div[role="slider"]') || 
                             volumeContainer.querySelector('.playback-bar') ||
                             volumeContainer.querySelector('div[class*="progress-bar"]');
        if (nativeSlider) {
            nativeSlider.style.display = 'none';
        }

        const wrapper = document.createElement('div');
        wrapper.id = 'fine-volume-wrapper';
        wrapper.style.cssText = `
            display: flex;
            flex-direction: row;
            align-items: center;
            justify-content: center;
            position: relative;
            gap: 10px;
            height: 100%;
        `;

        const customSlider = document.createElement('input');
        customSlider.id = 'custom-fine-volume';
        customSlider.type = 'range';
        customSlider.min = '0';
        customSlider.max = '100';
        customSlider.step = '0.1';
        
        config = {
            colorStart: getSetting('colorStart', '#ffffff'),
            colorEnd: getSetting('colorEnd', '#4a154b'),
            colorEmpty: getSetting('colorEmpty', '#282828'),
            colorTextStage2: getSetting('colorTextStage2', '#9370DB'),
            colorThumbStage2: getSetting('colorThumbStage2', '#9370DB'),
            percentStage: parseInt(getSetting('percentStage', '60')),
            sliderSplitPoint: parseInt(getSetting('sliderSplitPoint', '50')),
            sliderWidth: parseInt(getSetting('sliderWidth', '200')),
            showPercentage: getSetting('showPercentage', 'true') === 'true'
        };
        
        customSlider.value = volumeToSlider(Spicetify.Player.getVolume());

        const percentLabel = document.createElement('div');
        percentLabel.id = 'fine-volume-label';
        percentLabel.style.cssText = `
            font-size: 11px;
            font-weight: bold;
            font-family: var(--font-family, sans-serif);
            transition: color 0.2s ease;
            min-width: 32px;
            text-align: left;
        `;

        wrapper.appendChild(customSlider);
        wrapper.appendChild(percentLabel);
        volumeContainer.appendChild(wrapper);

        applyStylesAndUpdates();

        customSlider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            triggerSliderUpdate(val);
            Spicetify.Player.setVolume(sliderToVolume(val));
        });

        wrapper.addEventListener('wheel', (e) => {
            e.preventDefault();
            e.stopPropagation();

            let currentSliderVal = parseFloat(customSlider.value);
            const step = e.deltaY < 0 ? 2 : -2; 
            let newSliderVal = Math.min(100, Math.max(0, currentSliderVal + step));

            customSlider.value = newSliderVal;
            triggerSliderUpdate(newSliderVal);
            Spicetify.Player.setVolume(sliderToVolume(newSliderVal));
        }, { passive: false });
    }

    function openSettingsModal() {
        const modalContainer = document.createElement('div');
        modalContainer.id = 'fine-volume-modal';
        modalContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 15px;
            padding: 20px;
            color: #ffffff;
            font-family: var(--font-family, sans-serif);
            background-color: #181818;
        `;

        function createSettingRow(labelText, type, configKey, extraProps = {}) {
            const row = document.createElement('div');
            row.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 20px;';
            
            const label = document.createElement('label');
            label.innerText = labelText;
            label.style.fontSize = '14px';

            const input = document.createElement('input');
            input.type = type;
            
            if (type === 'checkbox') {
                input.checked = getSetting(configKey, 'true') === 'true';
                input.addEventListener('change', (e) => {
                    setSetting(configKey, e.target.checked ? 'true' : 'false');
                });
            } else {
                input.value = getSetting(configKey, config[configKey].toString());
                input.style.cssText = 'background: #282828; border: 1px solid #404040; color: white; padding: 4px 8px; border-radius: 4px; width: 80px;';
                Object.assign(input, extraProps);
                input.addEventListener('input', (e) => {
                    setSetting(configKey, e.target.value);
                });
            }

            row.appendChild(label);
            row.appendChild(input);
            return row;
        }

        modalContainer.appendChild(createSettingRow('Show Percentage Text', 'checkbox', 'showPercentage'));
        modalContainer.appendChild(createSettingRow('Slider Width (px)', 'number', 'sliderWidth', { min: 100, max: 400 }));
        modalContainer.appendChild(createSettingRow('Curve Limit Vol % (0-100)', 'number', 'percentStage', { min: 5, max: 95 }));
        modalContainer.appendChild(createSettingRow('Slider Split Point (0-100)', 'number', 'sliderSplitPoint', { min: 5, max: 95 }));
        
        modalContainer.appendChild(createSettingRow('Gradient Start Color', 'color', 'colorStart'));
        modalContainer.appendChild(createSettingRow('Gradient End Color', 'color', 'colorEnd'));
        modalContainer.appendChild(createSettingRow('Slider Track Color', 'color', 'colorEmpty'));
        modalContainer.appendChild(createSettingRow('Stage 2 Text Color', 'color', 'colorTextStage2'));
        modalContainer.appendChild(createSettingRow('Stage 2 Thumb Color (If text hidden)', 'color', 'colorThumbStage2'));
        
        Spicetify.PopupModal.display({
            title: 'FineVolume Configuration',
            content: modalContainer
        });
    }

    // RELIABLE TOPBAR BUTTON INJECTION
    // The "volume-2" icon is built-in and will always render correctly
    new Spicetify.Topbar.Button("FineVolume Settings", "⚙️", openSettingsModal);

    // Sync custom slider state if volume changes externally (e.g., media keys, system level)
    Spicetify.Player.addEventListener('volumechange', () => {
        const slider = document.getElementById('custom-fine-volume');
        if (slider) {
            const updatedVol = Spicetify.Player.getVolume();
            const sliderVal = volumeToSlider(updatedVol);
            slider.value = sliderVal;
            triggerSliderUpdate(sliderVal);
        }
    });

    // Monitor DOM mutations to re-inject the slider if Spotify re-renders the player UI
    const observer = new MutationObserver(() => injectCustomSlider());
    observer.observe(document.body, { childList: true, subtree: true });

    injectCustomSlider();
})();
