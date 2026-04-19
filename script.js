const prizes = [];
const winnerRegistry = new Map(); // name -> { prizeName, time }
let activeAnimation = null;

const prizeCountInput = document.getElementById("prizeCount");
const createPrizeBtn = document.getElementById("createPrizeBtn");
const prizeArea = document.getElementById("prizeArea");
const recordArea = document.getElementById("recordArea");
const resetBtn = document.getElementById("resetBtn");

const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const modalTime = document.getElementById("modalTime");
const rollingBox = document.getElementById("rolling");
const resultBox = document.getElementById("resultBox");
const closeModalBtn = document.getElementById("closeModalBtn");

createPrizeBtn.addEventListener("click", createPrizes);
resetBtn.addEventListener("click", resetAll);
closeModalBtn.addEventListener("click", closeModal);

function createPrizes() {
  const count = parseInt(prizeCountInput.value, 10);

  if (!count || count <= 0) {
    alert("請輸入正確的獎項數量");
    return;
  }

  prizes.length = 0;
  prizeArea.innerHTML = "";

  for (let i = 0; i < count; i++) {
    prizes.push({
      index: i,
      locked: false,
      drawn: false,
      originalList: [],
      filteredList: [],
      winners: [],
      drawTime: ""
    });

    prizeArea.insertAdjacentHTML("beforeend", renderPrizeCard(i));
  }
}

function renderPrizeCard(i) {
  return `
    <section class="prizeCard" id="prizeCard_${i}">
      <div class="prizeHeader">
        <h3>獎項 ${i + 1}</h3>
        <div class="prizeStatus" id="status_${i}">尚未鎖定</div>
      </div>

      <div class="prizeGrid">
        <div class="fieldGroup">
          <label for="name_${i}">獎項名稱</label>
          <input id="name_${i}" type="text" placeholder="例如：鑽粉守護獎" />
        </div>

        <div class="inlineFieldRow">
          <div class="fieldGroup">
            <label for="count_${i}">抽幾人</label>
            <input id="count_${i}" type="number" min="1" placeholder="請輸入人數" />
          </div>

          <label class="checkboxWrap">
            <input id="exclude_${i}" type="checkbox" checked />
            排除已中獎者
          </label>
        </div>

        <div class="fieldGroup">
          <label for="list_${i}">名單（一行一個人）</label>
          <textarea id="list_${i}" placeholder="請貼上名單"></textarea>
        </div>

        <div class="buttonRow">
          <button type="button" onclick="lockPrize(${i})">鎖定名單</button>
          <button type="button" id="drawBtn_${i}" onclick="drawPrize(${i})">抽這個獎</button>
        </div>

        <div id="summary_${i}"></div>
        <div id="display_${i}"></div>
      </div>
    </section>
  `;
}

function lockPrize(i) {
  const prize = prizes[i];
  if (!prize || prize.drawn) {
    return;
  }

  const textarea = document.getElementById(`list_${i}`);
  const prizeName = document.getElementById(`name_${i}`).value.trim();
  const rawNames = textarea.value
    .split("\n")
    .map(name => name.trim())
    .filter(Boolean);

  if (!prizeName) {
    alert("請先輸入獎項名稱");
    return;
  }

  if (rawNames.length === 0) {
    alert("請先輸入名單");
    return;
  }

  const uniqueNames = new Set(rawNames);
  if (uniqueNames.size !== rawNames.length) {
    alert("名單中有重複名稱，請先確認後再鎖定");
    return;
  }

  const excludeChecked = document.getElementById(`exclude_${i}`).checked;

  const originalList = rawNames.map((name, idx) => ({
    name,
    originalIndex: idx + 1
  }));

  const filteredList = [];
  const excludedList = [];

  for (const item of originalList) {
    if (excludeChecked && winnerRegistry.has(item.name)) {
      const winInfo = winnerRegistry.get(item.name);
      excludedList.push({
        ...item,
        wonPrizeName: winInfo.prizeName
      });
    } else {
      filteredList.push(item);
    }
  }

  prize.originalList = originalList;
  prize.filteredList = filteredList;
  prize.excludedList = excludedList;
  prize.excludeWinners = excludeChecked;
  prize.locked = true;

  textarea.disabled = true;
  document.getElementById(`name_${i}`).disabled = true;
  document.getElementById(`count_${i}`).disabled = false;
  document.getElementById(`exclude_${i}`).disabled = true;

  document.getElementById(`status_${i}`).textContent = "名單已鎖定";
  document.getElementById(`summary_${i}`).innerHTML = renderSummary(
    originalList.length,
    excludedList.length,
    filteredList.length
  );
  document.getElementById(`display_${i}`).innerHTML = renderLockedList(
    filteredList,
    excludedList,
    i
  );
}

function renderSummary(originalCount, excludedCount, availableCount) {
  return `
    <div class="infoSummary">
      <div>原始名單：${originalCount} 人</div>
      <div>已排除：${excludedCount} 人</div>
      <div>可抽名單：${availableCount} 人</div>
    </div>
  `;
}

function toggleLock(i) {
  const content = document.getElementById(`lockContent_${i}`);
  const arrow = document.getElementById(`arrow_${i}`);

  content.classList.toggle("collapsed");
  arrow.classList.toggle("rotate");
}

function renderLockedList(filteredList, excludedList, i) {

  let html = `
    <div class="lockBox">

      <div class="lockHeader" onclick="toggleLock(${i})">
        <span>📋 已鎖定名單</span>
        <span id="arrow_${i}" class="arrow">▶</span>
      </div>

      <div id="lockContent_${i}" class="lockContent collapsed">
        <div class="subTitle">可抽名單（${filteredList.length} 人）</div>

        <div class="nameGrid">
          ${filteredList.map(item => `
            <div class="nameItem">
              ${item.originalIndex}. ${item.name}
            </div>
          `).join("")}
        </div>
  `;

  if (excludedList.length > 0) {
    html += `
      <div class="excludeBox">
        <div class="excludeTitle">🚫 已排除（${excludedList.length} 人）</div>

        <div class="excludeList">
          ${excludedList.map(item => `
            <div class="excludeItem">
              ${item.originalIndex}. ${item.name}
              （已於 ${item.wonPrizeName} 中獎）
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  html += `
      </div>
    </div>
  `;

  return html;
}

function drawPrize(i) {
  const prize = prizes[i];

  if (!prize) return;

  if (!prize.locked) {
    alert("請先鎖定名單");
    return;
  }

  if (prize.drawn) {
    alert("此獎項已抽過，不能重抽");
    return;
  }

  const prizeName = document.getElementById(`name_${i}`).value.trim();
  const count = parseInt(document.getElementById(`count_${i}`).value, 10);

  if (!prizeName) {
    alert("請先輸入獎項名稱");
    return;
  }

  if (!count || count <= 0) {
    alert("請輸入正確的抽獎人數");
    return;
  }

  if (count > prize.filteredList.length) {
    alert("可抽名單不足，無法抽出這麼多人");
    return;
  }

  const drawTime = formatDateTime(new Date());
  const shuffled = shuffle([...prize.filteredList]);
  const winners = shuffled.slice(0, count);

  prize.drawn = true;
  prize.winners = winners;
  prize.drawTime = drawTime;

  for (const winner of winners) {
    winnerRegistry.set(winner.name, {
      prizeName,
      time: drawTime
    });
  }

  for (let idx = 0; idx < prizes.length; idx++) {
    if (idx !== i) {
      recomputeLockedPrize(idx);
    }
  }

  document.getElementById(`status_${i}`).textContent = "已完成抽獎";
  document.getElementById(`drawBtn_${i}`).disabled = true;

  showAnimation(
    prize.filteredList.map(item => item.name),
    winners,
    prizeName,
    drawTime
  );

  appendRecord(prizeName, winners, drawTime);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}

function formatDateTime(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function setRollingWidth(pool, winners) {
  rollingBox.style.width = "";

  const candidates = [
    ...pool,
    ...winners.map(item => item.name),
    "🎉 抽獎完成"
  ];

  const measure = document.createElement("span");
  const style = window.getComputedStyle(rollingBox);

  measure.style.position = "absolute";
  measure.style.visibility = "hidden";
  measure.style.whiteSpace = "nowrap";
  measure.style.fontSize = style.fontSize;
  measure.style.fontWeight = style.fontWeight;
  measure.style.letterSpacing = style.letterSpacing;
  measure.style.fontFamily = style.fontFamily;

  document.body.appendChild(measure);

  let maxWidth = 0;

  for (const text of candidates) {
    measure.innerText = text;
    const width = Math.ceil(measure.getBoundingClientRect().width);
    if (width > maxWidth) {
      maxWidth = width;
    }
  }

  document.body.removeChild(measure);
  rollingBox.style.width = `${maxWidth + 8}px`;
}

function showAnimation(pool, winners, title, drawTime) {
  clearAnimation();

  modalTitle.innerText = `🎉 ${title}`;
  modalTime.innerText = `抽獎時間：${drawTime}`;
  resultBox.innerHTML = "";
  rollingBox.innerText = "";
  modal.style.display = "flex";
  modal.setAttribute("aria-hidden", "false");

  setRollingWidth(pool, winners);

  let revealIndex = 0;
  let rollingPaused = false;

  const rollingTimer = setInterval(() => {
    if (rollingPaused) return;
    const randomName = pool[Math.floor(Math.random() * pool.length)];
    rollingBox.innerText = randomName;
  }, 80);

  const revealTimer = setInterval(() => {
    if (revealIndex >= winners.length) {
      clearInterval(revealTimer);
      clearInterval(rollingTimer);
      rollingBox.innerText = "🎉 抽獎完成";
      activeAnimation = null;
      return;
    }

    rollingPaused = true;
    rollingBox.innerText = winners[revealIndex].name;

    setTimeout(() => {
      resultBox.innerHTML += `
        <div class="resultLine">
          第 ${revealIndex + 1} 位得獎者：${winners[revealIndex].name}
          <br>
          原始序號：${winners[revealIndex].originalIndex}
        </div>
      `;

      resultBox.scrollTop = resultBox.scrollHeight;
      revealIndex += 1;
      rollingPaused = false;
    }, 350);
  }, 1500);

  activeAnimation = { rollingTimer, revealTimer };
}

function clearAnimation() {
  if (!activeAnimation) return;
  clearInterval(activeAnimation.rollingTimer);
  clearInterval(activeAnimation.revealTimer);
  activeAnimation = null;
}

function appendRecord(prizeName, winners, drawTime) {
  if (recordArea.querySelector(".emptyRecord")) {
    recordArea.innerHTML = "";
  }

  const card = document.createElement("div");
  card.className = "recordCard";

  card.innerHTML = `
    <h4>【${prizeName}】</h4>
    <div class="recordMeta">抽獎時間：${drawTime}</div>
    <div class="recordWinnerList">
      ${winners
      .map(
        (winner, idx) => `
            <div class="recordWinnerItem">
              第 ${idx + 1} 位得獎者：${winner.name}
              <br>
              原始序號：${winner.originalIndex}
            </div>
          `
      )
      .join("")}
    </div>
  `;

  recordArea.appendChild(card);
}

function closeModal() {
  modal.style.display = "none";
  modal.setAttribute("aria-hidden", "true");
  clearAnimation();
  rollingBox.innerText = "";
  rollingBox.style.width = "";
  resultBox.innerHTML = "";
  modalTime.innerText = "";
}

function resetAll() {
  if (!confirm("確定要重新開始本場抽獎嗎？")) {
    return;
  }

  closeModal();
  prizes.length = 0;
  winnerRegistry.clear();
  prizeArea.innerHTML = "";
  prizeCountInput.value = "";
  recordArea.innerHTML = `<div class="emptyRecord">尚未抽出任何獎項</div>`;
}

function recomputeLockedPrize(i) {
  const prize = prizes[i];
  if (!prize || !prize.locked || prize.drawn) return;

  const excludeChecked = prize.excludeWinners;

  let filteredList = [];
  let excludedList = [];

  for (const item of prize.originalList) {
    if (excludeChecked && winnerRegistry.has(item.name)) {
      const winInfo = winnerRegistry.get(item.name);
      excludedList.push({
        ...item,
        wonPrizeName: winInfo.prizeName
      });
    } else {
      filteredList.push(item);
    }
  }

  prize.filteredList = filteredList;
  prize.excludedList = excludedList;

  document.getElementById(`summary_${i}`).innerHTML = renderSummary(
    prize.originalList.length,
    excludedList.length,
    filteredList.length
  );

  document.getElementById(`display_${i}`).innerHTML = renderLockedList(
    filteredList,
    excludedList,
    i
  );
}