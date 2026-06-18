(async function FineVolumePlugin() {
    while (!Spicetify?.Player?.getVolume || !Spicetify?.Player?.setVolume) {
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log("%c[FineVolume] Градиент и крутилка настроены!", "color: #a020f0; font-weight: bold; font-size: 14px;");

    // === НАСТРОЙКИ ЦВЕТА ===
    const COLOR_START  = '#ffffff'; // Белый цвет в начале шкалы
    const COLOR_END    = '#4a154b'; // Темно-фиолетовый в конце шкалы (зоне буста)
    const COLOR_EMPTY  = '#282828'; // Глубокий серый/темный для неактивной части ползунка
    const COLOR_TEXT_STAGE2 = '#9370DB'; // Цвет процентажа в зоне точной настройки

    // === НАСТРОЙКИ ШКАЛЫ ГРОМКОСТИ ===
    // Реальный процент громкости (от 0 до 100), на котором начинается точная настройка.
    // Твоё значение 60 означает, что первая часть ползунка будет регулировать звук от 0% до 60%.
    const PERCENT_STAGE = 60; 

    // Точка излома на самом ползунке (от 0 до 100 пикселей шкалы). По умолчанию ровно посередине (50).
    const SLIDER_SPLIT_POINT = 50; 


    // Переводим проценты в доли для Spotify API (например, 60% -> 0.6)
    const stageVolumeLimit = PERCENT_STAGE / 100;

    // Добавляем CSS стили для красивого белого круглого бегунка без обрезки пикселей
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
            /* Стили круглого бегунка (для Chromium движка Spotify) */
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
            /* Легкое увеличение кружочка при наведении на сам ползунок */
            #custom-fine-volume:hover::-webkit-slider-thumb {
                transform: scale(1.2);
            }
        `;
        document.head.appendChild(style);
    }

    // Динамическая математика перевода положения ползунка в громкость Spotify
    function sliderToVolume(sliderVal) {
        if (sliderVal <= SLIDER_SPLIT_POINT) {
            return (sliderVal / SLIDER_SPLIT_POINT) * stageVolumeLimit;
        } else {
            const remainingSlider = 100 - SLIDER_SPLIT_POINT;
            const remainingVolume = 1.0 - stageVolumeLimit;
            return stageVolumeLimit + ((sliderVal - SLIDER_SPLIT_POINT) / remainingSlider) * remainingVolume;
        }
    }

    // Динамическая математика перевода громкости Spotify в положение ползунка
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

        function updateSliderView(sliderVal) {
            const realVolumePercent = Math.round(sliderToVolume(sliderVal) * 100);
            percentLabel.innerText = `${realVolumePercent}%`;

            // Цвет текста меняется в зависимости от того, перешли ли мы порог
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

        Spicetify.Player.addEventListener('volumechange', () => {
            const updatedVol = Spicetify.Player.getVolume();
            const sliderVal = volumeToSlider(updatedVol);
            customSlider.value = sliderVal;
            updateSliderView(sliderVal);
        });
    }

    const observer = new MutationObserver(() => injectCustomSlider());
    observer.observe(document.body, { childList: true, subtree: true });
    
    injectCustomSlider();
})();
