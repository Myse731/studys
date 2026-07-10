document.addEventListener('DOMContentLoaded', () => {
  // 1. DOM 요소 취득
  const form = document.getElementById('healthForm');
  const resultSection = document.getElementById('resultSection');
  const inputSection = document.getElementById('inputSection');
  const resetBtn = document.getElementById('resetBtn');
  const modifyBtn = document.getElementById('modifyBtn');
  const submitBtn = document.getElementById('submitBtn');

  const dietStartInput = document.getElementById('dietStart');
  const dietEndInput = document.getElementById('dietEnd');
  const conditionNone = document.getElementById('conditionNone');
  const conditionBoxes = document.querySelectorAll('input[name="conditions"]');

  const uploadZone = document.getElementById('uploadZone');
  const fileInput = document.getElementById('reportImage');
  const uploadPlaceholder = document.getElementById('uploadPlaceholder');
  const uploadPreview = document.getElementById('uploadPreview');
  const previewImage = document.getElementById('previewImage');
  const uploadRemoveBtn = document.getElementById('uploadRemoveBtn');

  let uploadedImageData = null;
  let finalGeneratedPlan = {};
  let currentWater = 0;
  let waterTarget = 2000;

  // === 1. 동적 스케일링 ===
  const MEAL_RATIOS = { breakfast: 0.25, lunch: 0.35, dinner: 0.30, snack: 0.10 };
  let lastFilteredPool = null;
  let lastTargetCal = 0;

  function scaleFoodItem(food, targetCal) {
    if (!food || food.cal <= 0) return food;
    const factor = targetCal / food.cal;
    return {
      ...food,
      cal: Math.round(food.cal * factor),
      protein: Math.round(food.protein * factor),
      carbs: Math.round(food.carbs * factor),
      fat: Math.round(food.fat * factor),
      baseCal: food.cal,
      scaleFactor: Math.round(factor * 100) / 100
    };
  }

  // === 2. 개별 셔플 ===
  function shuffleMeal(dayKey, mealType) {
    const dayData = finalGeneratedPlan[dayKey];
    if (!dayData || !lastFilteredPool) return;

    const pool = lastFilteredPool[mealType];
    if (!pool || pool.length === 0) return;

    const newFood = pool[Math.floor(Math.random() * pool.length)];
    const mealTarget = Math.round(lastTargetCal * (MEAL_RATIOS[mealType] || 0.25));
    const scaled = scaleFoodItem(newFood, mealTarget);
    dayData.plan[mealType] = { items: [scaled], actualCal: scaled.cal };

    const meals = dayData.plan;
    dayData.totals = {
      cal: meals.breakfast.items[0].cal + meals.lunch.items[0].cal + meals.dinner.items[0].cal + meals.snack.items[0].cal,
      protein: meals.breakfast.items[0].protein + meals.lunch.items[0].protein + meals.dinner.items[0].protein + meals.snack.items[0].protein,
      carbs: meals.breakfast.items[0].carbs + meals.lunch.items[0].carbs + meals.dinner.items[0].carbs + meals.snack.items[0].carbs,
      fat: meals.breakfast.items[0].fat + meals.lunch.items[0].fat + meals.dinner.items[0].fat + meals.snack.items[0].fat
    };

    renderSingleDayPlan(dayKey);
    updateShopList(getCurrentPlan());
  }

  function getCurrentPlan() {
    const activeTab = document.querySelector('.tab-btn.active');
    const key = activeTab ? activeTab.innerText : '1일차';
    return finalGeneratedPlan[key] ? finalGeneratedPlan[key].plan : null;
  }

  // === 3. 저장(인쇄) ===
  function handleSavePlan() {
    window.print();
  }

  // === 4. 쇼핑 일괄 검색 ===
  function openBulkShop() {
    const plan = getCurrentPlan();
    if (!plan) return;
    const allFoods = new Set();
    Object.values(plan).forEach(mealBlock => {
      if (mealBlock && mealBlock.items) {
        mealBlock.items.forEach(item => {
          if (item && item.name) {
            item.name.split('+').forEach(f => {
              const clean = f.trim();
              if (clean) allFoods.add(clean);
            });
          }
        });
      }
    });
    const query = Array.from(allFoods).join(' ');
    window.open('https://www.coupang.com/np/search?component=&q=' + encodeURIComponent(query), '_blank');
  }

  // === 5. 다크 모드 ===
  function initDarkMode() {
    const saved = localStorage.getItem('onefit-dark');
    if (saved === 'true') {
      document.documentElement.classList.add('dark');
      if (darkToggle) darkToggle.innerText = '🌙';
    }
  }

  function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('onefit-dark', isDark);
    if (darkToggle) darkToggle.innerText = isDark ? '🌙' : '☀️';
  }

  const darkToggle = document.getElementById('darkToggle');
  if (darkToggle) {
    darkToggle.addEventListener('click', toggleDarkMode);
  }
  initDarkMode();

  // 식단 백엔드 데이터베이스 모형
  const foodDB = {
    breakfast: [
      { name: '오트밀 + 바나나 + 아몬드', cal: 350, protein: 12, carbs: 58, fat: 10, tags: ['오트밀', '바나나', '견과류', '탄수화물'], benefit: '오트밀 베타글루칸이 콜레스테롤 조절, 아몬드 비타민E가 피부 건강' },
      { name: '통밀식빵 토스트 + 삶은계란 2개', cal: 380, protein: 20, carbs: 35, fat: 14, tags: ['통밀빵', '계란', '달걀'], benefit: '통밀 식이섬유가 포만감 유지, 계란은 완전단백질 공급원' },
      { name: '그릭요거트 + 그래놀라 + 블루베리', cal: 320, protein: 18, carbs: 42, fat: 9, tags: ['요거트', '그릭', '유제품'], benefit: '유산균이 장 건강 개선, 블루베리 안토시아닌이 항산화 효과' },
      { name: '현미밥 + 된장국 + 계란찜', cal: 370, protein: 16, carbs: 55, fat: 8, tags: ['현미밥', '계란', '달걀'], benefit: '현미 식이섬유가 혈당 조절, 된장 이소플라본이 골다공증 예방' },
      { name: '두부스크램블 + 통밀토스트', cal: 310, protein: 22, carbs: 30, fat: 12, tags: ['두부', '통밀빵'], benefit: '두부 식물성 단백질이 근육 형성, 통밀 식이섬유 풍부' },
      { name: '고구마 1개 + 삶은계란 2개 + 우유', cal: 400, protein: 22, carbs: 50, fat: 12, tags: ['고구마', '계란', '우유'], benefit: '고구마 베타카로틴이 면역력 강화, 우유 칼슘이 뼈 건강' },
      { name: '닭가슴살 샌드위치 + 오렌지주스', cal: 420, protein: 30, carbs: 45, fat: 10, tags: ['닭가슴살', '샌드위치'], benefit: '저지방 고단백 닭가슴살로 근육 유지, 오렌지 비타민C가 피로 회복' },
      { name: '프로틴 쉐이크 + 바나나 + 견과류', cal: 350, protein: 30, carbs: 35, fat: 11, tags: ['단백질', '바나나'], benefit: '단백질 보충이 근육 회복 촉진, 바나나 칼륨이 근경련 예방' },
      { name: '스크램블에그 + 아보카도 + 통밀토스트', cal: 430, protein: 24, carbs: 32, fat: 22, tags: ['계란', '아보카도'], benefit: '아보카도 불포화지방산이 심혈관 건강, 계란 단백질 풍부' }
    ],
    lunch: [
      { name: '현미밥 + 닭가슴살 샐러드 + 브로콜리', cal: 500, protein: 38, carbs: 55, fat: 12, tags: ['현미밥', '닭가슴살', '야채'], benefit: '브로콜리 설포라판이 항산화, 닭가슴살 단백질로 포만감' },
      { name: '연어포케 + 퀴노아 + 아보카도', cal: 520, protein: 32, carbs: 50, fat: 18, tags: ['연어', '생선', '아보카도'], benefit: '연어 오메가-3가 두뇌 건강, 퀴노아는 필수아미노산 완전단백질' },
      { name: '잡곡밥 + 불고기 + 무나물', cal: 550, protein: 30, carbs: 65, fat: 14, tags: ['잡곡밥', '소고기', '불고기'], benefit: '잡곡 식이섬유가 혈당 안정화, 무는 소화 효소 분비 촉진' },
      { name: '두부덮밥 + 채소볶음 + 미소시루', cal: 460, protein: 25, carbs: 58, fat: 13, tags: ['두부', '채소'], benefit: '두부 이소플라본이 폐경기 여성 건강, 채소 비타민과 미네랄 풍부' },
      { name: '현미밥 + 제육볶음 + 상추쌈', cal: 540, protein: 28, carbs: 60, fat: 16, tags: ['현미밥', '돼지고기', '제육'], benefit: '돼지고기 비타민B1이 피로 회복, 상추 락투카리움이 숙면 도움' },
      { name: '참치샐러드 + 고구마 + 삶은계란', cal: 480, protein: 34, carbs: 48, fat: 15, tags: ['참치', '고구마', '계란'], benefit: '참치 오메가-3가 염증 감소, 고구마 식이섬유가 장 운동 촉진' },
      { name: '오리훈제 + 현미밥 + 쌈채소', cal: 520, protein: 30, carbs: 48, fat: 18, tags: ['오리', '현미밥'], benefit: '오리 불포화지방이 혈관 건강, 쌈채소 비타민A가 시력 보호' }
    ],
    dinner: [
      { name: '현미밥 + 고등어구이 + 시금치나물', cal: 480, protein: 32, carbs: 50, fat: 14, tags: ['현미밥', '고등어', '생선'], benefit: '고등어 오메가-3가 뇌 기능 향상, 시금치 철분이 빈혈 예방' },
      { name: '닭가슴살 + 브로콜리 + 고구마', cal: 420, protein: 38, carbs: 42, fat: 8, tags: ['닭가슴살', '고구마', '야채'], benefit: '고단백 저지방 닭가슴살이 야간 근육 합성 촉진, 브로콜리 항산화' },
      { name: '소고기 스테이크 + 구운채소 + 현미밥', cal: 520, protein: 35, carbs: 45, fat: 18, tags: ['소고기', '스테이크', '현미밥'], benefit: '소고기 철분과 크레아틴이 체력 증진, 구운채소 영양소 흡수율↑' },
      { name: '두부스테이크 + 채소볶음 + 잡곡밥', cal: 430, protein: 28, carbs: 50, fat: 12, tags: ['두부', '잡곡밥'], benefit: '두부 식물성 단백질이 콜레스테롤 저하, 잡곡밥 영양 균형' },
      { name: '훈제연어 + 아보카도 샐러드 + 호밀빵', cal: 460, protein: 30, carbs: 35, fat: 20, tags: ['연어', '아보카도', '빵'], benefit: '연어 비타민D가 면역력 강화, 호밀 식이섬유가 변비 예방' },
      { name: '대패삼겹살 + 상추깻잎 + 현미밥', cal: 500, protein: 26, carbs: 40, fat: 22, tags: ['돼지고기', '삼겹살', '현미밥'], benefit: '깻잎 오메가-3와 항산화 성분, 상추는 신경 안정 효과' }
    ],
    snack: [
      { name: '아몬드 20알 + 블랙커피', cal: 160, protein: 6, carbs: 6, fat: 14, tags: ['견과류', '아몬드'], benefit: '아몬드 비타민E가 피부 건강, 커피 폴리페놀이 항산화' },
      { name: '그릭요거트 + 허니', cal: 140, protein: 10, carbs: 18, fat: 4, tags: ['그릭', '요거트'], benefit: '프로바이오틱스가 장내 유익균 증식, 소화 흡수 개선' },
      { name: '단백질 쉐이크 1잔', cal: 150, protein: 25, carbs: 8, fat: 3, tags: ['단백질', '프로틴'], benefit: '유청 단백질이 운동 후 근육 합성 촉진, 회복 시간 단축' },
      { name: '사과 1개 + 땅콩버터', cal: 180, protein: 5, carbs: 28, fat: 8, tags: ['과일', '사과'], benefit: '사과 펙틴이 콜레스테롤 조절, 땅콩 단백질이 에너지 보충' },
      { name: '삶은계란 2개', cal: 140, protein: 12, carbs: 2, fat: 10, tags: ['계란', '달걀'], benefit: '계란 단백질과 루테인이 눈 건강 및 근육 유지에 도움' }
    ]
  };

  const alternativeKeywords = {
    '돼지고기': ['제육', '삼겹살', '대패', '돈가스', '포크'],
    '소고기': ['불고기', '스테이크', '우둔살', '비프'],
    '달걀': ['계란', '스크램블', '후라이', '에그'],
    '생선': ['고등어', '연어', '참치', '꽁치', '조림']
  };

  const conditionModifiers = {
    diabetes: { note: '⚠️ 혈당 조절을 위해 통곡물·저당 위주 배정 및 정제 탄수화물을 대폭 제한했습니다.', keywords: ['저당', '통곡물'] },
    hypertension: { note: '⚠️ 나트륨 섭취를 최소화한 저염 가이드 식단입니다.', keywords: ['저염'] },
    hyperlipidemia: { note: '⚠️ 포화지방 및 불포화 콜레스테롤이 높은 고지방 육류 부위를 필터링했습니다.', keywords: ['저지방'] },
    gastritis: { note: '⚠️ 위 자극을 피하도록 소화가 잘되며 자극적이지 않은 순한 식품 위주로 세팅했습니다.', keywords: ['소화'] },
    other: { note: '⚠️ 기타 건강 상태를 반영한 맞춤 식단입니다.', keywords: [] }
  };

  // 2. 초기 캘린더 날짜 제어
  const todayStr = new Date().toISOString().split('T')[0];
  function addDays(dateStr, days) {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  }

  if (dietStartInput) {
    dietStartInput.value = todayStr;
    dietStartInput.min = todayStr;
    dietStartInput.addEventListener('change', () => {
      if (dietStartInput.value < todayStr) dietStartInput.value = todayStr;
      if (dietEndInput) {
        const minEnd = addDays(dietStartInput.value, 1);
        dietEndInput.min = minEnd;
        if (!dietEndInput.value || dietEndInput.value <= dietStartInput.value) {
          dietEndInput.value = addDays(dietStartInput.value, 7);
        }
      }
    });
  }
  if (dietEndInput) {
    dietEndInput.value = addDays(todayStr, 7);
    dietEndInput.min = addDays(todayStr, 1);
  }

  // 2b. 숫자 입력 음수 클램프
  ['age', 'height', 'weight'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        if (el.value !== '' && parseFloat(el.value) < 0) el.value = '0';
      });
    }
  });

  // 3. 건강상태 체크박스 상호 배타 로직
  conditionBoxes.forEach(box => {
    box.addEventListener('change', (e) => {
      if (e.target === conditionNone && conditionNone.checked) {
        conditionBoxes.forEach(cb => { if (cb !== conditionNone) cb.checked = false; });
      } else if (e.target !== conditionNone && e.target.checked) {
        if (conditionNone) conditionNone.checked = false;
      }
    });
  });

  // 4. 업로드 기능 바인딩
  if (uploadZone) {
    uploadZone.addEventListener('click', () => fileInput && fileInput.click());
    if (fileInput) {
      fileInput.addEventListener('change', (e) => handleImageUpload(e.target.files[0]));
    }
    uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
    uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
    uploadZone.addEventListener('drop', (e) => { e.preventDefault(); uploadZone.classList.remove('drag-over'); handleImageUpload(e.dataTransfer.files[0]); });
  }
  if (uploadRemoveBtn) {
    uploadRemoveBtn.addEventListener('click', (e) => { e.stopPropagation(); removeUploadedImage(); });
  }

  function handleImageUpload(file) {
    if (!file || !file.type.startsWith('image/')) return alert('이미지 파일만 가능합니다.');
    if (file.size > 10 * 1024 * 1024) return alert('10MB 제한을 초과합니다.');
    const reader = new FileReader();
    reader.onload = (e) => {
      uploadedImageData = e.target.result;
      if (previewImage) previewImage.src = uploadedImageData;
      if (uploadPlaceholder) uploadPlaceholder.style.display = 'none';
      if (uploadPreview) uploadPreview.style.display = 'inline-block';
    };
    reader.readAsDataURL(file);
  }

  function removeUploadedImage() {
    uploadedImageData = null;
    if (fileInput) fileInput.value = '';
    if (uploadPreview) uploadPreview.style.display = 'none';
    if (uploadPlaceholder) uploadPlaceholder.style.display = 'flex';
  }

  // === 알러지 성분표 스캔 (OCR/AI 연동 구조) ===
  const allergyScanBtn = document.getElementById('allergyScanBtn');
  const allergyScanInput = document.getElementById('allergyScanInput');
  const excludeFoodsInput = document.getElementById('excludeFoods');

  async function analyzeAllergyImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        return reject(new Error('이미지 파일만 가능합니다.'));
      }
      if (file.size > 10 * 1024 * 1024) {
        return reject(new Error('10MB 제한을 초과합니다.'));
      }
      const reader = new FileReader();
      reader.onload = async (e) => {
        const imageData = e.target.result;
        try {
          // Vision AI / OCR API 호출 지점 (현재는 시뮬레이션)
          // 실제 연동 시 fetch()로 API 전송 후 결과 매핑
          await new Promise(r => setTimeout(r, 1500));
          const detectedItems = simulateOCR(imageData);
          resolve(detectedItems);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('이미지 읽기 실패'));
      reader.readAsDataURL(file);
    });
  }

  function simulateOCR(imageData) {
    // OCR 데모 — 실제 API 연동 시 이 함수를 대체
    const samples = [
      ['대두', '밀', '우유'],
      ['땅콩', '난류(계란)', '새우'],
      ['돼지고기', '소고기', '닭고기'],
      ['아몬드', '호두', '땅콩'],
      ['글루텐', '유당', '카제인'],
      ['아황산염', '메밀', '조개류']
    ];
    const idx = Math.floor(Math.random() * samples.length);
    return samples[idx];
  }

  if (allergyScanBtn && allergyScanInput) {
    allergyScanBtn.addEventListener('click', () => allergyScanInput.click());

    allergyScanInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      allergyScanBtn.disabled = true;
      allergyScanBtn.innerText = '⏳ 스캔 중...';

      try {
        const detected = await analyzeAllergyImage(file);
        if (excludeFoodsInput) {
          const existing = excludeFoodsInput.value.trim();
          const newVal = detected.join(', ');
          excludeFoodsInput.value = existing ? existing + ', ' + newVal : newVal;
          excludeFoodsInput.focus();
        }
      } catch (err) {
        alert('스캔 실패: ' + err.message);
      } finally {
        allergyScanBtn.disabled = false;
        allergyScanBtn.innerText = '📷 스캔';
        allergyScanInput.value = '';
      }
    });
  }

  // 5. 정밀 제외 필터
  function filterAdvancedDB(includes, excludes) {
    const incArr = includes ? includes.split(',').map(s => s.trim()).filter(Boolean) : [];
    const excArr = excludes ? excludes.split(',').map(s => s.trim()).filter(Boolean) : [];

    let fullExcludes = [...excArr];
    excArr.forEach(word => {
      if (alternativeKeywords[word]) {
        fullExcludes = fullExcludes.concat(alternativeKeywords[word]);
      }
    });

    const filtered = {};
    for (const [mealType, items] of Object.entries(foodDB)) {
      let pool = items.filter(item => {
        const matchedExc = fullExcludes.some(ex => item.name.includes(ex) || item.tags.some(t => t.includes(ex)));
        return !matchedExc;
      });

      if (incArr.length > 0) {
        const priority = pool.filter(item => incArr.some(inc => item.name.includes(inc) || item.tags.some(t => t.includes(inc))));
        const general = pool.filter(item => !incArr.some(inc => item.name.includes(inc) || item.tags.some(t => t.includes(inc))));
        pool = [...priority, ...general];
      }
      filtered[mealType] = pool.length > 0 ? pool : foodDB[mealType];
    }
    return filtered;
  }

  // 6. 아웃링크 렌더링
  function renderShopSearchList(plan) {
    const container = document.getElementById('shopList');
    if (!container) return;
    container.innerHTML = '';
    const seenFoods = new Set();

    Object.values(plan).forEach(mealBlock => {
      mealBlock.items.forEach(item => {
        if (item && item.name) {
          item.name.split('+').forEach(f => {
            const cleanFood = f.trim();
            if (cleanFood && !seenFoods.has(cleanFood)) seenFoods.add(cleanFood);
          });
        }
      });
    });

    const sites = [
      { name: '네이버 쇼핑 최저가 비교', url: 'https://search.shopping.naver.com/search/all?query=', icon: '🔍' },
      { name: '쿠팡 최저가', url: 'https://www.coupang.com/np/search?component=&q=', icon: '🚚' },
      { name: 'SSG닷컴 특가', url: 'https://www.ssg.com/search.ssg?query=', icon: '🛒' }
    ];

    let siteIdx = 0;
    seenFoods.forEach((food) => {
      const targetSite = sites[siteIdx % sites.length];
      siteIdx++;
      const encodedUrl = targetSite.url + encodeURIComponent(food);

      const div = document.createElement('div');
      div.className = 'shop-item';
      div.innerHTML = `
        <span class="shop-food">${food}</span>
        <span class="shop-site">
          ${targetSite.icon} <strong>${targetSite.name}</strong>
          <a href="${encodedUrl}" target="_blank" rel="noopener noreferrer" class="shop-link">
            최저가 보러가기
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M7 17l9.2-9.2M17 17V7H7"/></svg>
          </a>
        </span>
      `;
      container.appendChild(div);
    });
  }

  function updateShopList(plan) {
    if (plan) renderShopSearchList(plan);
  }

  // === 식품 정보 및 건강 위험도/추천 매칭 엔진 ===
  function getFoodSafetyBadges(food) {
    if (!food) return '';
    let badges = '';

    // 1. 제외 식품 체크
    const excFoodsInput = document.getElementById('excludeFoods');
    const excFoodsVal = excFoodsInput ? excFoodsInput.value : '';
    const excArr = excFoodsVal ? excFoodsVal.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];
    
    let fullExcludes = [...excArr];
    excArr.forEach(word => {
      if (alternativeKeywords[word]) {
        fullExcludes = fullExcludes.concat(alternativeKeywords[word]);
      }
    });

    const matchedExc = fullExcludes.find(ex => food.name.toLowerCase().includes(ex) || (food.tags && food.tags.some(t => t.toLowerCase().includes(ex))));
    if (matchedExc) {
      badges += `<span class="badge badge-danger">⚠️ 제외 식품 감지 (${matchedExc})</span>`;
    }

    // 2. 건강 상태 필터 기반 안내 배지
    const activeConditions = [];
    document.querySelectorAll('input[name="conditions"]:checked').forEach(c => {
      if (c.value !== 'none') activeConditions.push(c.value);
    });

    activeConditions.forEach(cond => {
      if (cond === 'diabetes') {
        const warningKeywords = ['오렌지주스', '꿀', '허니', '바나나', '사과'];
        const recommendKeywords = ['현미밥', '통밀빵', '잡곡밥', '닭가슴살', '두부', '야채', '오트밀'];
        if (warningKeywords.some(kw => food.name.includes(kw) || (food.tags && food.tags.some(t => t.includes(kw))))) {
          badges += `<span class="badge badge-warning">⚠️ 당뇨 주의 (고당도 식품)</span>`;
        } else if (recommendKeywords.some(kw => food.name.includes(kw) || (food.tags && food.tags.some(t => t.includes(kw))))) {
          badges += `<span class="badge badge-success">🩺 당뇨 권장 (저당/통곡물)</span>`;
        }
      }
      if (cond === 'hypertension') {
        const warningKeywords = ['된장국', '제육', '불고기', '김치', '삼겹살'];
        const recommendKeywords = ['야채', '브로콜리', '시금치', '토마토', '바나나', '견과류', '아몬드'];
        if (warningKeywords.some(kw => food.name.includes(kw))) {
          badges += `<span class="badge badge-warning">⚠️ 고혈압 주의 (염분/지방)</span>`;
        } else if (recommendKeywords.some(kw => food.name.includes(kw) || (food.tags && food.tags.some(t => t.includes(kw))))) {
          badges += `<span class="badge badge-success">🩺 고혈압 권장 (고칼륨/저나트륨)</span>`;
        }
      }
      if (cond === 'hyperlipidemia') {
        const warningKeywords = ['삼겹살', '스테이크', '불고기', '제육'];
        const recommendKeywords = ['연어', '고등어', '아보카도', '두부', '오트밀', '견과류', '아몬드'];
        if (warningKeywords.some(kw => food.name.includes(kw))) {
          badges += `<span class="badge badge-warning">⚠️ 고지혈증 주의 (포화지방)</span>`;
        } else if (recommendKeywords.some(kw => food.name.includes(kw) || (food.tags && food.tags.some(t => t.includes(kw))))) {
          badges += `<span class="badge badge-success">🩺 고지혈증 권장 (불포화지방)</span>`;
        }
      }
      if (cond === 'gastritis') {
        const warningKeywords = ['블랙커피', '오렌지주스', '제육', '삼겹살', '커피'];
        const recommendKeywords = ['두부', '계란', '달걀', '요거트', '그릭'];
        if (warningKeywords.some(kw => food.name.includes(kw) || (food.tags && food.tags.some(t => t.includes(kw))))) {
          badges += `<span class="badge badge-warning">⚠️ 위염 주의 (카페인/자극성)</span>`;
        } else if (recommendKeywords.some(kw => food.name.includes(kw) || (food.tags && food.tags.some(t => t.includes(kw))))) {
          badges += `<span class="badge badge-success">🩺 위염 권장 (부드러운 단백질)</span>`;
        }
      }
    });

    return badges ? `<div class="food-safety-badges">${badges}</div>` : '';
  }

  // 7. 단일 일자 그리기
  function renderSingleDayPlan(dayKey) {
    const dataBlock = finalGeneratedPlan[dayKey];
    const container = document.getElementById('mealPlan');
    if (!dataBlock || !container) return;
    container.innerHTML = '';

    const labels = { breakfast: '🌅 아침', lunch: '☀️ 점심', dinner: '🌙 저녁', snack: '🍪 간식' };

    Object.entries(dataBlock.plan).forEach(([mealKey, mealData]) => {
      const div = document.createElement('div');
      div.className = 'meal-item';

      let foodTags = '';
      let benefitText = '';
      let safetyBadgesHtml = '';
      if (mealData && mealData.items) {
        mealData.items.forEach(it => {
          if (it && it.name) {
            it.name.split('+').forEach(f => {
              foodTags += `<span class="meal-food-tag">${f.trim()}</span>`;
            });
          }
          if (it && it.benefit) benefitText = it.benefit;
          safetyBadgesHtml += getFoodSafetyBadges(it);
        });
      }

      div.innerHTML = `
        <div class="meal-item-header">
          <h4>${labels[mealKey]}</h4>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="meal-cal">${mealData.actualCal || 0} kcal</span>
            <button class="btn-shuffle" data-day="${dayKey}" data-meal="${mealKey}" title="다른 메뉴로 바꾸기">🔄</button>
          </div>
        </div>
        <div class="meal-foods">${foodTags}</div>
        ${safetyBadgesHtml}
        ${benefitText ? `<div class="meal-benefit">💚 ${benefitText}</div>` : ''}
      `;
      container.appendChild(div);
    });

    const t = dataBlock.totals;
    const summary = document.createElement('div');
    summary.className = 'summary-box';
    const vLabel = dataBlock.variantLabel ? ` <span style="font-size:12px;color:#2d6a4f;background:#95d5b2;padding:1px 8px;border-radius:4px;">${dataBlock.variantLabel}</span>` : '';
    summary.innerHTML = `
      <strong>${dayKey} 영양 합계:</strong>${vLabel}
      <span>🔥 ${t.cal} kcal</span>
      <span style="color:#e74c3c;">🥩 단백질 ${t.protein}g</span>
      <span style="color:#3498db;">🌾 탄수화물 ${t.carbs}g</span>
      <span style="color:#9b59b6;">🧈 지방 ${t.fat}g</span>
    `;
    container.appendChild(summary);

    container.querySelectorAll('.btn-shuffle').forEach(btn => {
      btn.addEventListener('click', () => {
        shuffleMeal(btn.dataset.day, btn.dataset.meal);
      });
    });
  }

  // 8. 칼로리 코어 연산 엔진
  function calculateCore(g, w, h, a, activity, goal) {
    const bmr = g === 'male' ? (10 * w + 6.25 * h - 5 * a + 5) : (10 * w + 6.25 * h - 5 * a - 161);
    const tdee = bmr * activity;
    let target = tdee;
    if (goal === 'lose') target -= 500;
    else if (goal === 'gain') target += 300;
    else if (goal === 'muscle') target += 400;
    return { bmr, tdee, target, bmi: w / Math.pow(h / 100, 2) };
  }

  function parseVariantCount(txt) {
    if (!txt) return null;
    const m = txt.match(/\d+/);
    if (m) { const n = parseInt(m[0], 10); if (n >= 1 && n <= 30) return n; }
    return null;
  }

  // 9. 폼 추천 이벤트 리스너
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        if (dietStartInput && dietStartInput.value < todayStr) dietStartInput.value = todayStr;
        const startVal = dietStartInput ? dietStartInput.value : todayStr;
        const endVal = dietEndInput ? dietEndInput.value : todayStr;

        if (startVal && endVal && new Date(endVal) < new Date(startVal)) {
          return alert('종료일은 시작일보다 이후여야 합니다.');
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerText = '나만의 최적 식단 매칭 중...';
        }

        const nameEl = document.getElementById('name');
        const ageEl = document.getElementById('age');
        const heightEl = document.getElementById('height');
        const weightEl = document.getElementById('weight');
        const activityEl = document.getElementById('activity');
        const goalTxtEl = document.getElementById('goalText');
        const prefEl = document.getElementById('dietPreference');
        const incFoodsEl = document.getElementById('includeFoods');
        const excFoodsEl = document.getElementById('excludeFoods');

        const name = nameEl ? (nameEl.value || '사용자') : '사용자';
        const genderEl = document.querySelector('input[name="gender"]:checked');
        const gender = genderEl ? genderEl.value : 'male';
        const age = ageEl ? (parseInt(ageEl.value) || 30) : 30;
        const height = heightEl ? (parseFloat(heightEl.value) || 170) : 170;
        const weight = weightEl ? (parseFloat(weightEl.value) || 70) : 70;
        const activity = activityEl ? (parseFloat(activityEl.value) || 1.375) : 1.375;
        const goalTxt = goalTxtEl ? goalTxtEl.value : '';
        const pref = prefEl ? prefEl.value.trim() : '';
        const incFoods = incFoodsEl ? incFoodsEl.value : '';
        const excFoods = excFoodsEl ? excFoodsEl.value : '';

        const activeConditions = [];
        document.querySelectorAll('input[name="conditions"]:checked').forEach(c => {
          if (c.value !== 'none') activeConditions.push(c.value);
        });

        const diffTime = Math.abs(new Date(endVal) - new Date(startVal));
        let totalDays = isNaN(diffTime) ? 1 : (Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1);
        if (totalDays <= 0) totalDays = 1;

        const noticeContainer = document.getElementById('mealNotice');
        const totalVariants = parseVariantCount(pref);
        if (noticeContainer) {
          noticeContainer.innerHTML = '';
          if (pref && totalVariants && totalVariants < totalDays) {
            const item = document.createElement('div');
            item.className = 'notice-item info';
            item.innerText = `🔄 ${totalVariants}가지 버전의 식단을 순환 제공합니다 (${totalDays}일 중 매 ${Math.ceil(totalDays/totalVariants)}일마다 동일 식단)`;
            noticeContainer.appendChild(item);
          } else if (pref) {
            const item = document.createElement('div');
            item.className = 'notice-item info';
            item.innerText = '📋 반영한 식단 구성: ' + pref;
            noticeContainer.appendChild(item);
          }
          activeConditions.forEach(cond => {
            if (conditionModifiers[cond]) {
              const item = document.createElement('div');
              item.className = 'notice-item danger';
              item.innerText = conditionModifiers[cond].note;
              noticeContainer.appendChild(item);
            }
          });
        }

        let parsedGoal = 'maintain';
        const goalLower = goalTxt.toLowerCase();
        if (goalLower.includes('감량') || goalLower.includes('다이어트') || goalLower.includes('빼') || goalLower.includes('줄') || goalLower.includes('감소') || goalLower.includes('데피') || goalLower.includes('컷')) {
          parsedGoal = 'lose';
        } else if (goalLower.includes('증량') || goalLower.includes('찌우') || goalLower.includes('증가') || goalLower.includes('벌크') || goalLower.includes('키우')) {
          parsedGoal = 'gain';
        } else if (goalLower.includes('근육') || goalLower.includes('근성장') || goalLower.includes('벌크업')) {
          parsedGoal = 'muscle';
        }

        const cores = calculateCore(gender, weight, height, age, activity, parsedGoal);
        lastTargetCal = cores.target;

        if (document.getElementById('bmiValue')) document.getElementById('bmiValue').innerText = cores.bmi.toFixed(1);
        if (document.getElementById('bmiDesc')) document.getElementById('bmiDesc').innerText = cores.bmi < 18.5 ? '저체중' : cores.bmi < 23 ? '정상체중' : '과체중/비만';
        if (document.getElementById('bmrValue')) document.getElementById('bmrValue').innerText = `${Math.round(cores.bmr)} kcal`;
        if (document.getElementById('tdeeValue')) document.getElementById('tdeeValue').innerText = `${Math.round(cores.tdee)} kcal`;
        if (document.getElementById('targetCalValue')) document.getElementById('targetCalValue').innerText = `${Math.round(cores.target)} kcal`;
        
        let goalLabel = '하루 유지 필요 칼로리';
        if (parsedGoal === 'lose') goalLabel = '체중 감량 목표 칼로리 (-500kcal)';
        else if (parsedGoal === 'gain') goalLabel = '체중 증량 목표 칼로리 (+300kcal)';
        else if (parsedGoal === 'muscle') goalLabel = '근육량 증가 목표 칼로리 (+400kcal)';
        if (document.getElementById('targetCalDesc')) document.getElementById('targetCalDesc').innerText = goalLabel;

        const pGram = Math.round((cores.target * 0.3) / 4);
        const cGram = Math.round((cores.target * 0.4) / 4);
        const fGram = Math.round((cores.target * 0.3) / 9);
        if (document.getElementById('proteinMacro')) document.getElementById('proteinMacro').innerText = `30% (${pGram}g)`;
        if (document.getElementById('carbsMacro')) document.getElementById('carbsMacro').innerText = `40% (${cGram}g)`;
        if (document.getElementById('fatMacro')) document.getElementById('fatMacro').innerText = `30% (${fGram}g)`;
        if (document.getElementById('proteinBar')) document.getElementById('proteinBar').style.width = '30%';
        if (document.getElementById('carbsBar')) document.getElementById('carbsBar').style.width = '40%';
        if (document.getElementById('fatBar')) document.getElementById('fatBar').style.width = '30%';

        if (document.getElementById('userSummary')) {
          const periodStr = startVal && endVal ? ` | <span>계획 기간: ${startVal} ~ ${endVal} (${totalDays}일간)</span>` : '';
          const goalNote = goalTxt ? ` | <span>🎯 ${goalTxt}</span>` : '';
          const prefNote = pref ? ` | <span>📋 ${pref}</span>` : '';
          document.getElementById('userSummary').innerHTML = `
            <span><strong>${name}</strong> 님</span> | <span>${gender==='male'?'남성':'여성'} (${age}세)</span> | 
            <span>${height}cm / ${weight}kg</span>${periodStr}${goalNote}${prefNote}
          `;
        }

        // 예상 체중 변화 시뮬레이터 렌더링
        renderWeightSimulator(weight, cores.target, cores.tdee, totalDays);

        // 수분 트래커 카드 초기화
        waterTarget = Math.round(weight * 30);
        currentWater = 0;
        if (document.getElementById('waterTargetValue')) {
          document.getElementById('waterTargetValue').innerText = `${waterTarget} ml`;
        }
        if (document.getElementById('waterCurrentText')) {
          document.getElementById('waterCurrentText').innerText = `0 / ${waterTarget} ml`;
        }
        if (document.getElementById('waterProgressBar')) {
          document.getElementById('waterProgressBar').style.width = '0%';
        }
        if (document.getElementById('waterTrackerCard')) {
          document.getElementById('waterTrackerCard').style.display = 'block';
        }

        // === 동적 스케일링 ===
        const filteredPool = filterAdvancedDB(incFoods, excFoods);
        lastFilteredPool = filteredPool;
        finalGeneratedPlan = {};
        const tabMenuBar = document.getElementById('dayTabs');
        if (tabMenuBar) tabMenuBar.innerHTML = '';

        const mealTargets = {};
        Object.entries(MEAL_RATIOS).forEach(([mk, ratio]) => {
          mealTargets[mk] = Math.round(cores.target * ratio);
        });

        let variantCount = Math.min(parseVariantCount(pref) || totalDays, totalDays);
        if (variantCount <= 0) variantCount = 1;

        const variants = [];
        for (let v = 0; v < variantCount; v++) {
          const pick = (pool) => pool[Math.floor(Math.random() * pool.length)];
          variants.push({
            breakfast: scaleFoodItem(pick(filteredPool.breakfast), mealTargets.breakfast),
            lunch: scaleFoodItem(pick(filteredPool.lunch), mealTargets.lunch),
            dinner: scaleFoodItem(pick(filteredPool.dinner), mealTargets.dinner),
            snack: scaleFoodItem(pick(filteredPool.snack), mealTargets.snack)
          });
        }

        for (let d = 1; d <= totalDays; d++) {
          const dayKey = `${d}일차`;
          const r = variants[(d - 1) % variants.length] || {
            breakfast: filteredPool.breakfast[0],
            lunch: filteredPool.lunch[0],
            dinner: filteredPool.dinner[0],
            snack: filteredPool.snack[0]
          };

          const variantIdx = (d - 1) % variants.length;
          finalGeneratedPlan[dayKey] = {
            variantLabel: variants.length > 1 ? `V${variantIdx + 1}` : '',
            plan: {
              breakfast: { items: [r.breakfast], actualCal: r.breakfast.cal },
              lunch: { items: [r.lunch], actualCal: r.lunch.cal },
              dinner: { items: [r.dinner], actualCal: r.dinner.cal },
              snack: { items: [r.snack], actualCal: r.snack.cal }
            },
            totals: {
              cal: r.breakfast.cal + r.lunch.cal + r.dinner.cal + r.snack.cal,
              protein: r.breakfast.protein + r.lunch.protein + r.dinner.protein + r.snack.protein,
              carbs: r.breakfast.carbs + r.lunch.carbs + r.dinner.carbs + r.snack.carbs,
              fat: r.breakfast.fat + r.lunch.fat + r.dinner.fat + r.snack.fat
            }
          };

          if (tabMenuBar) {
            const tabBtn = document.createElement('button');
            tabBtn.type = 'button';
            tabBtn.className = `tab-btn ${d === 1 ? 'active' : ''}`;
            tabBtn.innerText = dayKey;
            tabBtn.addEventListener('click', () => {
              document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
              tabBtn.classList.add('active');
              renderSingleDayPlan(dayKey);
            });
            tabMenuBar.appendChild(tabBtn);
          }
        }

        renderSingleDayPlan('1일차');
        if (finalGeneratedPlan['1일차']) {
          renderShopSearchList(finalGeneratedPlan['1일차'].plan);
        }

        if (document.getElementById('topShopCard')) document.getElementById('topShopCard').style.display = 'block';

        if (uploadedImageData) {
          if (document.getElementById('reportImageDisplay')) document.getElementById('reportImageDisplay').src = uploadedImageData;
          if (document.getElementById('reportCard')) document.getElementById('reportCard').style.display = 'block';
        } else {
          if (document.getElementById('reportCard')) document.getElementById('reportCard').style.display = 'none';
        }

        setTimeout(() => {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<span>식단 추천 받기</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`;
          }
          if (inputSection) inputSection.style.display = 'none';
          if (resultSection) resultSection.style.display = 'block';
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 600);

      } catch (err) {
        alert('[OneFit 오류] ' + err.message);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `<span>식단 추천 받기</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`;
        }
      }
    });
  }

  // 10. 수정 버튼 리스너
  function resetToInputMode() {
    if (resultSection) resultSection.style.display = 'none';
    if (document.getElementById('waterTrackerCard')) {
      document.getElementById('waterTrackerCard').style.display = 'none';
    }
    if (inputSection) {
      inputSection.style.display = 'block';
      inputSection.scrollIntoView({ behavior: 'smooth' });
    }
  }

  if (modifyBtn) {
    modifyBtn.addEventListener('click', resetToInputMode);
  }

  // 11. 초기화 버튼 리스너
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('모든 입력 내용이 초기화됩니다. 처음부터 다시 작성하시겠습니까?')) {
        if (form) form.reset();
        removeUploadedImage();
        if (dietStartInput) dietStartInput.value = todayStr;
        resetToInputMode();
      }
    });
  }

  // 3. 저장(인쇄) 버튼
  const saveBtn = document.getElementById('savePlanBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', handleSavePlan);
  }

  // 4. 쇼핑 일괄 검색 버튼
  const bulkShopBtn = document.getElementById('bulkShopBtn');
  if (bulkShopBtn) {
    bulkShopBtn.addEventListener('click', openBulkShop);
  }

  // 12. 수분 트래커 버튼 리스너
  const drinkCupBtn = document.getElementById('drinkCupBtn');
  const resetCupBtn = document.getElementById('resetCupBtn');

  if (drinkCupBtn) {
    drinkCupBtn.addEventListener('click', () => {
      currentWater += 250;
      const pct = Math.min((currentWater / waterTarget) * 100, 100);
      if (document.getElementById('waterCurrentText')) {
        document.getElementById('waterCurrentText').innerText = `${currentWater} / ${waterTarget} ml`;
      }
      if (document.getElementById('waterProgressBar')) {
        document.getElementById('waterProgressBar').style.width = `${pct}%`;
      }
    });
  }

  if (resetCupBtn) {
    resetCupBtn.addEventListener('click', () => {
      currentWater = 0;
      if (document.getElementById('waterCurrentText')) {
        document.getElementById('waterCurrentText').innerText = `0 / ${waterTarget} ml`;
      }
      if (document.getElementById('waterProgressBar')) {
        document.getElementById('waterProgressBar').style.width = '0%';
      }
    });
  }

  // 13. 예상 체중 시뮬레이터 렌더링 함수
  function renderWeightSimulator(weight, targetCal, tdee, totalDays) {
    const simulatorContainer = document.getElementById('weightSimulator');
    const timeline = document.getElementById('simulationTimeline');
    if (!simulatorContainer || !timeline) return;

    const calorieDiff = tdee - targetCal;
    const dailyLoss = calorieDiff / 7700;
    const totalLoss = dailyLoss * totalDays;
    const finalWeight = weight - totalLoss;

    simulatorContainer.style.display = 'block';
    timeline.innerHTML = '';

    // 시작 노드
    addTimelineNode(timeline, '시작', `${weight.toFixed(1)}kg`, 'active');

    // 주차별 또는 일정 간격 노드 계산
    const interval = totalDays <= 7 ? 1 : 7;
    const steps = Math.ceil(totalDays / interval);
    
    for (let i = 1; i <= steps; i++) {
      const days = Math.min(i * interval, totalDays);
      const loss = dailyLoss * days;
      const currentW = weight - loss;
      const label = days === totalDays ? '종료' : (interval === 1 ? `${days}일차` : `${i}주차`);
      const subLabel = `${currentW.toFixed(1)}kg`;
      const diffText = loss >= 0 ? `-${loss.toFixed(1)}kg` : `+${Math.abs(loss).toFixed(1)}kg`;
      
      addTimelineNode(timeline, label, `${subLabel} (${diffText})`, days === totalDays ? 'final' : '');
    }
  }

  function addTimelineNode(parent, label, value, className) {
    const node = document.createElement('div');
    node.className = `timeline-node ${className || ''}`;
    node.innerHTML = `
      <div class="node-circle"></div>
      <div class="node-content">
        <span class="node-label">${label}</span>
        <span class="node-value">${value}</span>
      </div>
    `;
    parent.appendChild(node);
  }

  // === 레시피 데이터베이스 ===
  const recipeDB = {
    drink: [
      { name: '바나나 두유 스무디', time: '5분', ingredients: ['바나나', '두유', '꿀'], steps: ['바나나는 껍질을 벗겨 작게 자른다', '두유와 꿀을 넣고 믹서기에 간다', '기호에 따라 얼음을 추가한다'], tip: '두유 대신 우유나 아몬드 밀크로 대체 가능', benefit: '바나나 칼륨이 근경련 예방, 두유 이소플라본이 뼈 건강에 도움' },
      { name: '블루베리 요거트 스무디', time: '5분', ingredients: ['블루베리', '요거트', '바나나'], steps: ['블루베리는 씻어 물기를 뺀다', '바나나와 요거트를 함께 넣고 간다', '냉동 블루베리를 사용하면 더 시원하게'], tip: '사과나 케일을 추가해도 맛있어요', benefit: '블루베리 안토시아닌이 눈 건강과 항산화에 탁월' },
      { name: '녹색 해독 주스', time: '5분', ingredients: ['시금치', '사과', '레몬'], steps: ['시금치는 깨끗이 씻는다', '사과는 껍질째 씻어 씨를 제거한다', '레몬즙을 짜고 모든 재료를 믹서에 넣어 간다'], tip: '코코넛 워터를 베이스로 하면 더 산뜻해요', benefit: '시금치 철분과 엽산이 빈혈 예방, 레몬 비타민C가 면역력 강화' },
      { name: '고구마 라떼', time: '10분', ingredients: ['고구마', '우유'], steps: ['고구마는 껍질을 벗겨 찐다', '익은 고구마를 으깬다', '우유를 데워 고구마와 함께 믹서에 간다', '계피가루를 뿌리면 감칠맛 UP'], tip: '꿀이나 메이플 시럽으로 단맛 조절', benefit: '고구마 베타카로틴이 피부 건강, 우유 칼슘이 골밀도 증가' },
      { name: '당근 사과 생강 주스', time: '5분', ingredients: ['당근', '사과', '생강'], steps: ['당근과 사과를 깨끗이 씻어 적당히 자른다', '생강은 얇게 썬다', '모든 재료를 믹서에 넣고 간다'], tip: '생강 대신 강황을 넣어도 좋아요', benefit: '당근 비타민A가 시력 보호, 생강 진저롤이 혈액순환 개선' },
      { name: '오트밀 바나나 쉐이크', time: '5분', ingredients: ['오트밀', '바나나', '우유'], steps: ['오트밀을 우유에 2분간 불린다', '바나나를 넣고 함께 간다', '견과류를 토핑하면 더 고소해요'], tip: '우유 대신 두유나 물 사용 가능', benefit: '오트밀 베타글루칸이 콜레스테롤 저하, 포만감 오래 지속' },
      { name: '포도 요거트 스무디', time: '5분', ingredients: ['포도', '요거트', '꿀'], steps: ['포도는 깨끗이 씻어 반으로 자른다', '요거트와 꿀을 넣고 믹서에 간다', '얼음을 넣어 시원하게 즐긴다'], tip: '포도는 씨 없는 청포도가 더 좋아요', benefit: '포도 폴리페놀이 심혈관 건강, 요거트 유산균이 장 건강' },
      { name: '상추 사과 주스', time: '5분', ingredients: ['상추', '사과', '레몬'], steps: ['상추는 깨끗이 씻어 손으로 뜯는다', '사과는 껍질째 씻어 씨를 뺀다', '레몬즙과 함께 믹서에 넣어 간다'], tip: '상추 대신 케일이나 시금치로 대체 가능', benefit: '상추 락투카리움이 숙면 유도, 사과 펙틴이 장 운동 촉진' },
      { name: '감자 우유 스프', time: '10분', ingredients: ['감자', '우유', '버터'], steps: ['감자는 껍질을 벗겨 작게 자른다', '감자를 물에 삶아 익힌다', '익은 감자와 우유, 버터를 믹서에 간다', '소금과 후추로 간한다'], tip: '생크림을 넣으면 더 고소해요', benefit: '감자 비타민C가 피로 회복, 우유 단백질이 근육 유지' },
      { name: '고구마 사과 주스', time: '5분', ingredients: ['고구마', '사과', '계피'], steps: ['고구마는 찐 후 식혀서 껍질을 벗긴다', '사과는 껍질째 씻어 씨를 뺀다', '계피가루와 함께 믹서에 넣고 간다'], tip: '꿀을 약간 추가하면 더 달콤해요', benefit: '계피 신남알데히드가 혈당 조절, 고구마 식이섬유가 변비 예방' }
    ],
    food: [
      { name: '닭가슴살 샐러드', time: '10분', ingredients: ['닭가슴살', '브로콜리', '아보카도'], steps: ['닭가슴살을 찌거나 삶아 결대로 찢는다', '브로콜리는 끓는 물에 데친다', '아보카도를 깍둑썰기한다', '모든 재료를 볼에 담고 드레싱을 뿌린다'], tip: '올리브오일과 레몬즙만으로도 충분히 맛있어요', benefit: '닭가슴살 고단백 저지방으로 근육 형성, 아보카도 불포화지방이 심혈관 건강' },
      { name: '두부 스크램블', time: '7분', ingredients: ['두부', '계란', '채소'], steps: ['두부는 물기를 제거하고 으깬다', '계란을 풀어 두부와 섞는다', '팬에 기름을 두르고 채소를 볶는다', '두부 계란물을 부어 스크램블한다'], tip: '양파, 파프리카 등 남은 채소를 활용하세요', benefit: '두부 식물성 단백질이 골다공증 예방, 계란 루테인이 눈 건강' },
      { name: '고구마 닭가슴살 볼', time: '15분', ingredients: ['고구마', '닭가슴살', '계란'], steps: ['고구마는 찌거나 전자레인지로 익힌다', '닭가슴살은 곱게 다진다', '익힌 고구마를 으깨고 다진 닭가슴살과 섞는다', '계란을 넣어 반죽해 동그랗게 빚는다', '팬에 노릇하게 굽는다'], tip: '호박이나 감자로 대체 가능', benefit: '고구마 식이섬유로 포만감, 닭가슴살 단백질로 근육 회복 촉진' },
      { name: '연어 아보카도 보울', time: '10분', ingredients: ['연어', '아보카도', '현미밥'], steps: ['연어는 먹기 좋은 크기로 썬다', '아보카도는 깍둑썰기한다', '그릇에 현미밥을 담고 연어와 아보카도를 얹는다', '간장과 참기름으로 간한다'], tip: '신선한 연어가 없다면 참치 통조림으로 대체 OK', benefit: '연어 오메가-3가 두뇌 건강, 현미 식이섬유가 혈당 안정화' },
      { name: '계란 야채 찜', time: '12분', ingredients: ['계란', '채소', '두부'], steps: ['채소는 잘게 다진다', '두부는 으깨고 계란을 풀어 섞는다', '다진 채소와 두부 계란물을 섞는다', '찜기에 10분간 찐다'], tip: '애호박, 당근 등 냉장고 남은 채소 활용', benefit: '계란 완전단백질이 성장 발달, 두부 칼슘이 뼈 건강 유지' },
      { name: '오트밀 계란전', time: '8분', ingredients: ['오트밀', '계란', '채소'], steps: ['오트밀을 살짝 갈아 가루로 만든다', '계란을 풀고 오트밀가루를 섞는다', '다진 채소를 넣고 소금으로 간한다', '팬에 얇게 펴 노릇하게 굽는다'], tip: '밀가루 대신 오트밀로 더 건강하게', benefit: '오트밀 식이섬유가 콜레스테롤 저하, 계란 단백질이 에너지 공급' },
      { name: '삼겹살 상추쌈', time: '10분', ingredients: ['삼겹살', '상추', '마늘'], steps: ['삼겹살은 팬에 노릇하게 굽는다', '상추는 깨끗이 씻어 물기를 뺀다', '마늘은 얇게 썬다', '상추에 구운 삼겹살과 마늘을 얹어 쌈을 싼다'], tip: '쌈장이나 기름장에 찍어 먹으면 더 맛있어요', benefit: '마늘 알리신이 면역력 강화, 상추 비타민K가 뼈 건강에 도움' },
      { name: '감자 닭가슴살 샐러드', time: '10분', ingredients: ['감자', '닭가슴살', '계란'], steps: ['감자는 껍질째 삶아 으깬다', '닭가슴살은 삶아 결대로 찢는다', '계란은 삶아 다진다', '모든 재료를 마요네즈와 소금으로 간해 섞는다'], tip: '플레인 요거트를 넣으면 더 가볍고 건강해요', benefit: '감자 비타민B6가 피로 개선, 닭가슴살 단백질이 근육 합성' },
      { name: '고구마 감자 볶음', time: '10분', ingredients: ['고구마', '감자', '당근'], steps: ['고구마와 감자는 껍질을 벗겨 채썬다', '당근도 채썬다', '팬에 기름을 두르고 모든 채소를 볶는다', '소금과 후추로 간한다'], tip: '베이컨이나 소시지를 추가하면 더 고소해요', benefit: '당근 베타카로틴이 항산화, 고구마 식이섬유가 장 건강 개선' },
      { name: '상추밥 주먹밥', time: '5분', ingredients: ['밥', '상추', '참기름'], steps: ['상추는 잘게 썬다', '밥에 상추와 참기름, 소금을 넣고 섞는다', '동그랗게 주먹밥을 만든다'], tip: '참기름 대신 들기름을 쓰면 더 고소해요', benefit: '참기름 세사민이 항산화, 간단한 한 끼로 식사 대용 가능' },
      { name: '포도 닭가슴살 볶음', time: '12분', ingredients: ['닭가슴살', '포도', '양파'], steps: ['닭가슴살은 먹기 좋게 썰어 소금 후추로 밑간한다', '포도는 반으로 자르고 양파는 채썬다', '팬에 닭가슴살을 먼저 볶다가 양파와 포도를 넣는다', '간장 한 스푼으로 간하고 마무리한다'], tip: '포도의 달콤함이 닭가슴살을 부드럽게 해줘요', benefit: '포도 레스베라트롤이 항노화, 양파 퀘르세틴이 혈행 개선' }
    ]
  };

  function renderRecipeCard(recipe, index) {
    const card = document.createElement('div');
    card.className = 'recipe-card-item';
    const stepsHtml = recipe.steps.map((s, i) => `<p class="recipe-step"><span class="step-num">${i + 1}</span> ${s}</p>`).join('');
    const searchUrl = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(recipe.name + ' 레시피');
    card.innerHTML = `
      <div class="recipe-card-header">
        <h4>${recipe.name}</h4>
        <span class="recipe-time-badge">⏱️ ${recipe.time}</span>
      </div>
      ${recipe.benefit ? `<div class="recipe-benefit">💚 ${recipe.benefit}</div>` : ''}
      <div class="recipe-ingredients">
        ${recipe.ingredients.map(i => `<span class="recipe-ingr-tag">${i}</span>`).join('')}
      </div>
      <div class="recipe-detail" id="recipeDetail${index}" style="display:none;">
        <div class="recipe-steps">${stepsHtml}</div>
        ${recipe.tip ? `<div class="recipe-tip">💡 <strong>대체 팁</strong>: ${recipe.tip}</div>` : ''}
        <a href="${searchUrl}" target="_blank" rel="noopener" class="recipe-video-btn">📺 유튜브 조리 영상 보기</a>
      </div>
      <button type="button" class="recipe-toggle-btn" data-target="recipeDetail${index}">👩‍🍳 조리법 보기</button>
    `;
    return card;
  }

  function showRecipeCategory(category) {
    const grid = document.getElementById('recipeGrid');
    if (!grid) return;
    const recipes = recipeDB[category] || [];
    grid.innerHTML = '';
    recipes.forEach((recipe, i) => {
      const card = renderRecipeCard(recipe, i);
      grid.appendChild(card);
    });
    grid.querySelectorAll('.recipe-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        if (!target) return;
        const isOpen = target.style.display === 'block';
        target.style.display = isOpen ? 'none' : 'block';
        btn.innerText = isOpen ? '👩‍🍳 조리법 보기' : '🔼 조리법 닫기';
      });
    });
  }

  document.querySelectorAll('.recipe-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.recipe-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      showRecipeCategory(tab.dataset.category);
    });
  });

  // === 레시피 모드 토글 ===
  const recipeToggleBtn = document.getElementById('recipeToggleBtn');
  const recipeSection = document.getElementById('recipeSection');
  let previousInputDisplay = 'block';
  let previousResultDisplay = 'none';

  if (recipeToggleBtn && recipeSection) {
    recipeToggleBtn.addEventListener('click', () => {
      const isActive = recipeToggleBtn.classList.toggle('active');
      recipeToggleBtn.innerText = isActive ? '✕ 닫기' : '🥗 레시피';
      recipeSection.style.display = isActive ? 'block' : 'none';
      
      if (isActive) {
        // 레시피 모드 진입 시 현재 상태 저장
        if (inputSection) previousInputDisplay = inputSection.style.display || 'block';
        if (resultSection) previousResultDisplay = resultSection.style.display || 'none';
        
        if (inputSection) inputSection.style.display = 'none';
        if (resultSection) resultSection.style.display = 'none';
        
        const activeTab = document.querySelector('.recipe-tab.active');
        showRecipeCategory(activeTab ? activeTab.dataset.category : 'drink');
      } else {
        // 레시피 모드 해제 시 이전 상태 복원
        if (inputSection) inputSection.style.display = previousInputDisplay;
        if (resultSection) resultSection.style.display = previousResultDisplay;
      }
    });
  }

  // recipe toggle btn 추가: 결과 섹션에서 레시피 닫을 때 버튼 상태도 리셋
  function resetRecipeToggle() {
    if (recipeToggleBtn) {
      recipeToggleBtn.classList.remove('active');
      recipeToggleBtn.innerText = '🥗 레시피';
    }
    if (recipeSection) recipeSection.style.display = 'none';
    if (inputSection && resultSection && resultSection.style.display !== 'block') {
      inputSection.style.display = 'block';
    }
  }

  // 결과화면 수정/초기화 시 레시피도 닫기
  const origModifyClick = modifyBtn ? modifyBtn.addEventListener : null;
  const origResetClick = resetBtn ? resetBtn.addEventListener : null;

  // intercept modify/reset to also reset recipe
  if (modifyBtn) {
    modifyBtn.addEventListener('click', resetRecipeToggle);
  }
  if (resetBtn) {
    resetBtn.addEventListener('click', resetRecipeToggle);
  }
});
