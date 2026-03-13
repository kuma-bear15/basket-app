/*************************************************
 * グローバル状態
 *************************************************/
let members = [];          // 登録された全メンバー
let teams = [];            // 現在のチーム構成
let matches = [];          // 総当たり戦の試合データ
let memberId = 1;          // メンバーID採番用
let previousTeams = null;  // 前回のチーム構成（似すぎ防止用）
let editingIndex = null;   // 編集対象を保持

/*************************************************
 * localStorage で保存する
 *************************************************/
function saveData() {
    const data = {
        members,
        memberId
    };
    localStorage.setItem("basketAppData", JSON.stringify(data));
}

function loadData() {
    const raw = localStorage.getItem("basketAppData");
    if (!raw) return;

    const data = JSON.parse(raw);
    members = data.members || [];
    memberId = data.memberId || 1;

    renderMembers();
}

/*************************************************
 * Utility
 *************************************************/
function shuffle(arr) {
    return [...arr].sort(() => Math.random() - 0.5);
}
function average(arr) {
    return arr.reduce((a, b) => a + b, 0) / arr.length;
}


/*************************************************
 * タブ切り替え
 *************************************************/
document.querySelectorAll(".tab").forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
    };
});


/*************************************************
 * メンバー登録
 *************************************************/
function addMembers() {
    const names = document.getElementById("bulkNames").value
        .split("\n").map(n => n.trim()).filter(Boolean);

    const gender = document.getElementById("gender").value;
    const level = Number(document.getElementById("level").value);

    names.forEach(name => {
        members.push({ id: memberId++, name, gender, level, rest: false });
    });

    document.getElementById("bulkNames").value = "";
    saveData();
    renderMembers();
}

function renderMembers() {
    const ul = document.getElementById("memberList");
    ul.innerHTML = "";
    document.getElementById("memberCount").textContent = members.length;

    members.forEach((m, i) => {
        const li = document.createElement("li");
        li.innerHTML = `
            <div class="member-row">
                <span class="member-name ${m.rest ? 'member-rest' : ''} ${m.gender === "female" ? "female-member" : ""}">
                    ${m.name}
                </span>
                <div class="member-actions">
                    <button onclick="toggleRest(${i})">${m.rest ? "復帰" : "休憩"}</button>
                    <button onclick="editMember(${i})">編集</button>
                    <button onclick="deleteMember(${i})">削除</button>
                </div>
            </div>
        `;
        ul.appendChild(li);
    });

    updateActiveCount();
    saveData();
}

// メンバー編集
function editMember(i) {
    editingIndex = i;

    const m = members[i];

    document.getElementById("editName").value = m.name;
    document.getElementById("editGender").value = m.gender;
    document.getElementById("editLevel").value = m.level;

    document.getElementById("editModal").style.display = "flex";
}

// メンバー編集を保存
function saveEdit() {
    if (editingIndex === null) return;

    const name = document.getElementById("editName").value.trim();
    const gender = document.getElementById("editGender").value;
    const level = Number(document.getElementById("editLevel").value);

    if (!name) {
        alert("名前を入力してください");
        return;
    }

    members[editingIndex].name = name;
    members[editingIndex].gender = gender;
    members[editingIndex].level = level;

    saveData();
    renderMembers();
    renderTeams();
    closeModal();
}

// モーダル閉じる
function closeModal() {
    document.getElementById("editModal").style.display = "none";
    editingIndex = null;
}

function deleteMember(i) {
    members.splice(i, 1);
    renderMembers();
}

function toggleRest(i) {
    members[i].rest = !members[i].rest;
    renderMembers();
    renderTeams();
    saveData();
}


/*************************************************
 * ダミーデータ生成（任意人数）
 *************************************************/
// function generateDummyMembers() {
//     const count = Number(document.getElementById("dummyCount").value);
//     if (!count || count < 1) {
//         alert("人数を入力してください");
//         return;
//     }

//     members = [];
//     memberId = 1;

//     for (let i = 1; i <= count; i++) {
//         const gender = Math.random() < 0.3 ? "female" : "male";
//         const level = Math.random() < 0.3 ? 1 : Math.random() < 0.7 ? 2 : 3;

//         members.push({
//             id: memberId++,
//             name: `テスト${String(i).padStart(2, "0")}`,
//             gender,
//             level,
//             rest: false
//         });
//     }

//     renderMembers();
//     showToast(`${count} 人のダミーデータを生成しました`);
//     saveData();
// }


/*************************************************
 * チーム分け
 *************************************************/
function assignMembersToTeams(list, type) {
    list.forEach(m => {
        let bestTeam = null;

        teams.forEach(t => {
            if (!bestTeam) {
                bestTeam = t;
                return;
            }

            if (type === "female") {
                if (t.femaleCount < bestTeam.femaleCount ||
                    (t.femaleCount === bestTeam.femaleCount && t.members.length < bestTeam.members.length)) {
                    bestTeam = t;
                }
            } else if (type === "beginner") {
                if (t.beginnerCount < bestTeam.beginnerCount ||
                    (t.beginnerCount === bestTeam.beginnerCount && t.members.length < bestTeam.members.length)) {
                    bestTeam = t;
                }
            } else {
                if (t.members.length < bestTeam.members.length) {
                    bestTeam = t;
                }
            }
        });

        bestTeam.members.push(m);
        if (m.gender === "female") bestTeam.femaleCount++;
        if (m.level === 1) bestTeam.beginnerCount++;
    });
}

function createTeams(teamCount) {
    teams = Array.from({ length: teamCount }, (_, i) => ({
        name: String.fromCharCode(65 + i),
        members: [],
        activeStart: 0,
        win: 0,
        lose: 0,
        femaleCount: 0,
        beginnerCount: 0
    }));

    const pool = shuffle([...members]);

    const females   = pool.filter(m => m.gender === "female");
    const beginners = pool.filter(m => m.level === 1 && m.gender !== "female");
    const others    = pool.filter(m => m.gender !== "female" && m.level !== 1);

    assignMembersToTeams(females, "female");
    assignMembersToTeams(beginners, "beginner");
    assignMembersToTeams(others, "other");

    teams.forEach(t => {
        t.members = arrangeWithoutConsecutive(t.members);
    });

    showToast("チーム分けを実行しました");
}

function avoidSimilarTeams(prev, current) {
    for (let i = 0; i < prev.length; i++) {
        const prevTeam = prev[i];
        const currTeam = current[i];

        const prevIds = prevTeam.members.map(m => m.id);
        const currIds = currTeam.members.map(m => m.id);
        const overlap = currIds.filter(id => prevIds.includes(id)).length;
        if (overlap >= 3) return true;

        const avgPrev = average(prevTeam.members.map(m => m.level));
        const avgCurr = average(currTeam.members.map(m => m.level));
        if (Math.abs(avgPrev - avgCurr) < 0.3) return true;

        const prevFemale = prevTeam.members.filter(m => m.gender === "female").length;
        const currFemale = currTeam.members.filter(m => m.gender === "female").length;
        if (prevFemale === currFemale) return true;
    }
    return false;
}

function createTeamsHandler() {
    const count = Number(document.getElementById("teamCount").value);

    if (members.length < count * 5) {
        alert("人数が足りません");
        return;
    }

    let retry = 0;
    const MAX_RETRY = 20;

    do {
        createTeams(count);
        retry++;
    } while (previousTeams && avoidSimilarTeams(previousTeams, teams) && retry < MAX_RETRY);

    previousTeams = JSON.parse(JSON.stringify(teams));

    createMatches();
    renderTeams();
    renderMatches();
    renderLeagueMatrix();
    updateProgress();
}

function updateActiveCount() {
    const active = members.filter(m => !m.rest).length;
    const span = document.getElementById("activeCount");
    if (span) span.textContent = active;
}

/*************************************************
 * 並び順制御（女性・ビギナー連続防止）
 *************************************************/
function isValidOrder(list) {
    for (let i = 0; i < list.length - 1; i++) {
        if (list[i].gender === "female" && list[i + 1].gender === "female") return false;
        if (list[i].level === 1 && list[i + 1].level === 1) return false;
    }

    if (list.length >= 3) {
        const last2 = list.slice(-2);
        const isSpecial = m => (m.gender === "female" || m.level === 1);
        if (isSpecial(last2[0]) && isSpecial(last2[1])) return false;
    }

    return true;
}

function arrangeWithoutConsecutive(members) {
    if (members.length <= 2) return members;

    const MAX_TRY = 300;

    for (let t = 0; t < MAX_TRY; t++) {
        const shuffled = shuffle(members);
        const result = [];
        const pool = [...shuffled];

        while (pool.length > 0) {
            let placed = false;

            for (let i = 0; i < pool.length; i++) {
                const cand = pool[i];
                const last = result[result.length - 1];

                if (!last ||
                    !(
                        (last.gender === "female" && cand.gender === "female") ||
                        (last.level === 1 && cand.level === 1)
                    )
                ) {
                    result.push(cand);
                    pool.splice(i, 1);
                    placed = true;
                    break;
                }
            }

            if (!placed) result.push(pool.shift());
        }

        if (isValidOrder(result)) return result;
    }

    showToast("⚠ 並び条件を完全には満たせませんでした");
    return members;
}


/*************************************************
 * チーム描画（現在試合中 / 待機）
 *************************************************/

/**
 * ★★★ 重要修正ポイント ★★★
 * t.members を active → rest の順に並び替えることで
 * activeIndex のズレを完全に解消し、
 * スタメンが必ず 5 人になるようにする。
 */
function reorderMembersForDisplay(t) {
    const active = t.members.filter(m => !m.rest);
    const rest   = t.members.filter(m => m.rest);
    t.members = [...active, ...rest];
}

function teamCardHTML(t) {

    // 表示用の並び順を作る
    const active = t.members.filter(m => !m.rest);
    const rest   = t.members.filter(m => m.rest);

    const total = t.members.length;
    const restCount = t.members.filter(m => m.rest).length;
    const activeCount = total - restCount;

    // 出場人数（最大5）
    const playingCount = activeCount >= 5 ? 5 : activeCount;

    let html = `
        <div class="team-card">
            <h3>
                <span>
                    チーム ${t.name}
                    <span class="team-count">
                        👥 ${total}人（休憩${restCount}）
                    </span>
                </span>
                <button onclick="rotate('${t.name}')">交代</button>
            </h3>
            <p class="team-stats">
                勝ち：<span class="win">${t.win}</span>　
                負け：<span class="lose">${t.lose}</span>
            </p>
            <ul>
    `;

    t.members.forEach((m, i) => {
        html += `
            <li class="
                ${m.rest ? 'member-rest' : ''}
                ${isStarter(t, t.members.indexOf(m)) ? 'starter' : ''}
                ${m.gender === 'female' ? 'female-member' : ''}
            ">
                <div class="team-member-row">
                    <span class="team-member-name">#${i + 1} ${m.name}</span>
                    <button onclick="toggleRestById(${m.id})">
                        ${m.rest ? '復帰' : '休憩'}
                    </button>
                </div>
            </li>`;
    });

    html += "</ul></div>";
    return html;
}

function toggleRestById(id) {
    const m = members.find(x => x.id === id);
    if (!m) return;
    m.rest = !m.rest;
    renderMembers();
    renderTeams();
    saveData();
}

function renderTeams() {
    const currentArea = document.getElementById("currentTeams");
    const waitingArea = document.getElementById("waitingTeams");

    currentArea.innerHTML = "";
    waitingArea.innerHTML = "";

    const currentMatch = matches.find(m => m.winner === null);
    const currentNames = currentMatch ? [currentMatch.a, currentMatch.b] : [];

    const waitingTeams = teams.filter(t => !currentNames.includes(t.name));
    const waitingCount = waitingTeams.length;

    const width = `calc(${100 / waitingCount}% - 12px)`;
    waitingArea.style.setProperty("--waiting-width", width);

    teams.forEach(t => {
        const div = document.createElement("div");

        if (currentNames.includes(t.name)) {
            div.className = "current-team-card fade-in";
            div.innerHTML = teamCardHTML(t);
            currentArea.appendChild(div);
        } else {
            div.className = "waiting-team-card fade-in";
            div.style.flex = `1 1 var(--waiting-width)`;
            div.innerHTML = teamCardHTML(t);
            waitingArea.appendChild(div);
        }
    });
}


/*************************************************
 * スタメン判定
 *************************************************/
function isStarter(t, i) {
    const activeMembers = t.members.filter(m => !m.rest);
    const activeCount = activeMembers.length;

    if (activeCount <= 5) {
        return !t.members[i].rest;
    }

    if (t.members[i].rest) return false;

    // active内での位置を取得
    const activeIndex = activeMembers.indexOf(t.members[i]);

    const start = t.activeStart;

    return (activeIndex - start + activeCount) % activeCount < 5;
}

/*************************************************
 * 交代（rotate）
 *************************************************/
function rotate(name) {
    const t = teams.find(t => t.name === name);

    const active = t.members.filter(m => !m.rest);

    if (active.length <= 5) {
        showToast("休憩メンバーが多いため交代できません");
        return;
    }

    t.activeStart = (t.activeStart + 5) % active.length;
    renderTeams();
}

/*************************************************
 * 試合生成・勝敗入力
 *************************************************/
function createMatches() {
    matches = [];
    const names = teams.map(t => t.name);
    if (names.length % 2 !== 0) names.push(null);

    const rounds = names.length - 1;
    const half = names.length / 2;
    let arr = [...names];

    for (let r = 0; r < rounds; r++) {
        for (let i = 0; i < half; i++) {
            const a = arr[i];
            const b = arr[arr.length - 1 - i];
            if (a && b) matches.push({ a, b, winner: null });
        }
        arr = [arr[0], ...arr.slice(2), arr[1]];
    }

    // ★ Aチームはじまりになるように調整
    const firstIndex = matches.findIndex(m => m.a === "A" || m.b === "A");
    if (firstIndex > 0) {
        const firstMatch = matches.splice(firstIndex, 1)[0];
        matches.unshift(firstMatch);
    }
}

function renderMatches() {
    const tb = document.getElementById("matchList");
    tb.innerHTML = "";

    matches.forEach((m, i) => {
        const tr = document.createElement("tr");

        const isCurrent = m.winner === null;
        const isFinished = m.winner !== null;

        tr.className =
            isCurrent ? "current-match" :
            isFinished ? "finished-match" : "";

        tr.innerHTML = `
            <td>${i + 1}</td>
            <td>
                <span class="${isCurrent ? 'current-team' : ''}">${m.a}</span>
                vs
                <span class="${isCurrent ? 'current-team' : ''}">${m.b}</span>
            </td>
            <td>
                <button class="match-win-button ${m.winner === m.a ? "win" : ""}"
                    onclick="setWinner(${i}, '${m.a}')">${m.a}</button>

                <button class="match-win-button ${m.winner === m.b ? "win" : ""}"
                    onclick="setWinner(${i}, '${m.b}')">${m.b}</button>

                <button class="reset-button" onclick="resetWinner(${i})">↩</button>
            </td>
        `;

        tb.appendChild(tr);
    });
}

function setWinner(i, name) {
    const m = matches[i];

    if (m.winner) {
        const prevWin = teams.find(t => t.name === m.winner);
        const prevLose = teams.find(t =>
            t.name !== m.winner && (t.name === m.a || t.name === m.b)
        );
        prevWin.win--;
        prevLose.lose--;
    }

    m.winner = name;

    const win = teams.find(t => t.name === name);
    const lose = teams.find(t =>
        t.name !== name && (t.name === m.a || t.name === m.b)
    );
    win.win++;
    lose.lose++;

    renderTeams();
    renderMatches();
    renderLeagueMatrix();
    updateProgress();
}

function resetWinner(i) {
    const m = matches[i];
    if (!m.winner) return;

    const win = teams.find(t => t.name === m.winner);
    const lose = teams.find(t =>
        t.name !== m.winner && (t.name === m.a || t.name === m.b)
    );

    win.win--;
    lose.lose--;

    m.winner = null;

    renderTeams();
    renderMatches();
    renderLeagueMatrix();
    updateProgress();
}


/*************************************************
 * 試合進行バー
 *************************************************/
function updateProgress() {
    const finished = matches.filter(m => m.winner).length;
    const total = matches.length;

    const percent = total === 0 ? 0 : (finished / total) * 100;

    document.getElementById("progressFill").style.width = percent + "%";
    document.getElementById("progressText").textContent =
        `試合進行：${finished} / ${total}`;
}


/*************************************************
 * 対戦表（マトリクス）
 *************************************************/
function renderLeagueMatrix() {
    const table = document.getElementById("leagueMatrix");
    table.innerHTML = "";

    const head = document.createElement("tr");
    head.innerHTML = "<th></th>" + teams.map(t => `<th>${t.name}</th>`).join("");
    table.appendChild(head);

    teams.forEach(r => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<th>${r.name}</th>`;
        teams.forEach(c => {
            if (r.name === c.name) {
                tr.innerHTML += `<td class="self">—</td>`;
            } else {
                const m = matches.find(
                    x => (x.a === r.name && x.b === c.name) || (x.b === r.name && x.a === c.name)
                );
                if (!m || !m.winner) tr.innerHTML += `<td class="pending"></td>`;
                else if (m.winner === r.name) tr.innerHTML += `<td class="win">○</td>`;
                else tr.innerHTML += `<td class="lose">×</td>`;
            }
        });
        table.appendChild(tr);
    });
}


/*************************************************
 * トースト通知
 *************************************************/
function showToast(message) {
    const t = document.getElementById("toast");
    t.textContent = message;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2000);
}

/*************************************************
 * ページ読み込み時に実行
 *************************************************/
window.onload = () => {
    loadData();
};