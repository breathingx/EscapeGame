// =================================================
// GAME STATE 
// =================================================



// global variables
let team;
let gameData = {};

// tracking progress in the main game
let huidigeOpdracht = 0;
let correcteAntwoorden = 0;
let score = 0;
let totaal_opdrachten = 0;
let zitOpTussenPagina = false;
let correcteCodes = [false, false];

let foutPogingen = 0;
let antwoordIsCorrect = false;

// scores for minigames
let simon_punten = 0; //simon says is not used at the moment, but is planned on being used
const ENABLE_SIMON_SAYS = false;
let blockly_punten = 0;

let truthLieProgress = 0;
let truthLieMaxVragen = 6;

// tracking hints usage
let hintGebruiktPerVraag = 0;
let laatsteHintTijd = 0;
let gebruikteHints = [];
const maxHints = 3;
const hintCooldown = 180;
let hintInterval = null;

// bonus questions
let verzameldeBonusVragen = JSON.parse(localStorage.getItem("bonusVragen")) || [];



// =================================================
// TIMER 
// =================================================
// total game time in seconds (used for the countdown and to calculate time spent)
const TOTAAL_SECONDEN = 60 * 60;

//  timer in the game, counts down to give a sence of urgency
if (
    document.getElementById("timer")
) {

    const timerElement = document.getElementById("timer");

    if (!localStorage.getItem("totalSeconds")) {
        localStorage.setItem("totalSeconds", TOTAAL_SECONDEN);
    }

    // counting down as time moves on
    function updateTimer() {
        let totalSeconds = parseInt(localStorage.getItem("totalSeconds"));

        let minutes = Math.floor(totalSeconds / 60);
        let seconds = totalSeconds % 60;

        let formattedMinutes = String(minutes).padStart(2, '0');
        let formattedSeconds = String(seconds).padStart(2, '0');

        timerElement.textContent = formattedMinutes + ":" + formattedSeconds;

        if (totalSeconds > 0) {
            totalSeconds--;
            localStorage.setItem("totalSeconds", totalSeconds);
        } else {
            clearInterval(countdown);
            alert("Tijd is op!");
            localStorage.removeItem("totalSeconds");
            window.location.href = "home.html";
        }
    }

    const countdown = setInterval(updateTimer, 1000);
    updateTimer();
}



// =================================================
// DATA 
// =================================================


function getTruthLieChips() {
    return Array.from({ length: truthLieMaxVragen }, (_, i) =>
        document.getElementById(`truth-lie-Q${i + 1}`)
    );
}


// loading in data form the specific team data files
async function laadGameData(team) {
    const response = await fetch(`data/${team}.json`);
    gameData = {};
    gameData[team] = await response.json();
}


// The codes for each team to match at the end of the game
const teamCodes = {
    aandrijving: "AA00",
    programma: "PR00",
    klankbron: "KL00"
};

// the truth or lie questions, loaded from data/truthlie.json
let truthLieVragen = {};

async function laadTruthLieVragen() {
    const response = await fetch("data/truthlie.json");
    truthLieVragen = await response.json();
}




var truthLieCorrect = [false, false, false, false, false, false];

// =================================================
// NAVIGATION
// =================================================

// function to go to the home page
function gaNaarHome() {
    window.location.href = "home.html";
}

// =================================================
// INDEX: VIDEO
// =================================================

// button for the first video is only shown after a certain amount of time
if (document.getElementById("buttons")) {

    setTimeout(() => {
        document.getElementById("buttons").classList.add("show");
        document.getElementById("buttons").classList.remove("hidden");
    }, 3000);// 60000

}

// Opens vimeo videos in full scree
function initVimeoPlayers() {
    const wrappers = document.querySelectorAll(".vimeo-wrapper");
    if (wrappers.length === 0) return;

    const setupPlayers = () => {
        wrappers.forEach((wrapper) => {
            if (wrapper.dataset.vimeoInitialized) return;

            const iframe = wrapper.querySelector("iframe");
            const playBtn = wrapper.querySelector(".vimeo-play-btn");
            if (!iframe || !playBtn || !iframe.getAttribute("src")) return;

            wrapper.dataset.vimeoInitialized = "true";
            const player = new Vimeo.Player(iframe);

            playBtn.addEventListener("click", () => {
                playBtn.classList.add("is-hidden");

                // Call synchronously inside the click event so browsers allow fullscreen
                player.requestFullscreen().catch(() => {
                    // Fallback: plays inline on devices that block iframe fullscreen (e.g. iPhone Safari)
                });

                player.play().catch(() => {
                    playBtn.classList.remove("is-hidden");
                });
            });

            player.on("ended", () => {
                player.exitFullscreen().catch(() => {});
                player.setCurrentTime(0);
                playBtn.classList.remove("is-hidden");
            });
        });
    };

    if (typeof Vimeo !== "undefined" && Vimeo.Player) {
        setupPlayers();
    } else {
        const existingScript = document.querySelector('script[src*="player.vimeo.com/api/player.js"]');
        if (existingScript) {
            existingScript.addEventListener("load", setupPlayers);
        } else {
            const vimeoScript = document.createElement("script");
            vimeoScript.src = "https://player.vimeo.com/api/player.js";
            vimeoScript.onload = setupPlayers;
            document.head.appendChild(vimeoScript);
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initVimeoPlayers);
} else {
    initVimeoPlayers();
}

// =================================================
// GAME INITIALISATION 
// =================================================


// starts a new game by resetting all the saved progress,
// storing the selected team and redirecting to the intro video
function startGame(gekozenTeam) {

    localStorage.setItem("team", gekozenTeam);
    localStorage.setItem("opdracht", 0);
    localStorage.setItem("correct", 0);
    localStorage.setItem("score", 0);
    localStorage.setItem("totalSeconds", TOTAAL_SECONDEN);

    localStorage.removeItem("bonusVragen");
    localStorage.removeItem("tussenGezien");
    localStorage.removeItem("simon_done"); 
    localStorage.removeItem("blockly_done");
    document.body.classList.add("fade-out");

    setTimeout(() => {
        window.location.href = "video/video.html?team=" + gekozenTeam + "&type=intro";
    }, 300);
}

// initializes the game when the main template page is loaded
// loads saved progress, game data and determines which screen should be shown next
if (window.location.pathname.includes("template.html") &&
    localStorage.getItem("team") !== "presentatie"
) {

    (async () => {

        team = localStorage.getItem("team");

        await laadGameData(team);
        await laadTruthLieVragen();
        totaal_opdrachten = gameData[team].opdrachten.length;

        initializeBonusQuestions();

        huidigeOpdracht = parseInt(localStorage.getItem("opdracht")) || 0;
        correcteAntwoorden = parseInt(localStorage.getItem("correct")) || 0;
        score = parseInt(localStorage.getItem("score")) || 0;

        const progressBar = document.getElementById("progressBar");
        if (team && progressBar) {
            progressBar.classList.add(team);
        }

        if (!team || !gameData[team]) {
            window.location.href = "home.html";
        }
        else if (huidigeOpdracht >= totaal_opdrachten) {
            window.location.href = "codes.html";
        }
        else if (correcteAntwoorden > huidigeOpdracht) {
            volgendeOpdracht();  
        }
        else {
            laadOpdracht();
        }
        
        document.addEventListener("keydown", function(event) {
            if (event.key !== "Enter") return;

            const actieBtn = document.getElementById("actieBtn");
            // ignore Enter while a minigame has hidden the button, or during the 1.5s feedback
            if (actieBtn.style.display === "none" || actieBtn.disabled) return;

            verwerkActie();
        });

    })();
}


// Loads all bonus questions for the selected team
// and preserves which questions have already been answered correctly
function initializeBonusQuestions() {

    const opgeslagenBonusVragen = JSON.parse(localStorage.getItem("bonusVragen")) || [];

    verzameldeBonusVragen = gameData[team].opdrachten.flatMap(opdracht =>

        (opdracht.tussenPagina?.bonus || []).map(bonus => {

            const opgeslagenBonus = opgeslagenBonusVragen.find(
                opgeslagen =>
                    opgeslagen.vraag === bonus.vraag &&
                    opgeslagen.antwoord === bonus.antwoord
            );

            return {
                vraag: bonus.vraag,
                antwoord: bonus.antwoord,
                gehaald: opgeslagenBonus?.gehaald || false
            };
        })
    );

    localStorage.setItem("bonusVragen", JSON.stringify(verzameldeBonusVragen));
}



// ensures the correct styling to the page based on the team
function applyTeamTheme() {

    const team = localStorage.getItem("team");

    if (!team) return;

    document.body.classList.remove(
        "team-aandrijving",
        "team-programma",
        "team-klankbron"
    );

    document.body.classList.add(`team-${team}`);
}

// =================================================
// GAME LOGIC 
// =================================================


// updates the header information: team name, current exersise and score
function initHeader() {
    const team = localStorage.getItem("team");
    const opdracht = parseInt(localStorage.getItem("opdracht")) || 0;
    const score = localStorage.getItem("score") || 0;

    const teamTitel = document.getElementById("teamTitel");
    const opdrachtNummer = document.getElementById("opdrachtNummer");
    const scoreDisplay = document.getElementById("scoreDisplay");

    if (teamTitel) {
        teamTitel.textContent = team.charAt(0).toUpperCase() + team.slice(1);
    }

    if (opdrachtNummer) {
        opdrachtNummer.textContent = "Opdracht " + (opdracht + 1) + " van " + (totaal_opdrachten);
    }

    if (scoreDisplay) {
        scoreDisplay.textContent = String(score).padStart(5, '0');
    }
}

// initializes header information once the page has loaded
window.addEventListener("DOMContentLoaded", () => {
    initHeader();
});


// =================================================
// BASIC EXERCISE LOGIC
// =================================================

function laadAntwoordInvoer(opdracht) {
    const container1 = document.getElementById("codeInputContainer1");
    const container2 = document.getElementById("codeInputContainer2");
    const container3 = document.getElementById("codeInputContainer3");

    // Maak de huidige invoer leeg
    container1.innerHTML = "";
    if(container2) container2.innerHTML = "";
    if(container3) container3.innerHTML = "";

    // Meerkeuzevragen gebruiken vier knoppen
    if (opdracht.type === "Meerkeuze") {
        return;
    }

    container1.classList.add("codeInputContainer");
    if (opdracht.invoerType === "double") {

        container2.style.display = "flex";
        
        function createInput(id) {
            const input = document.createElement("input");
            input.type = "text";
            input.id = id;
            input.placeholder = "Voer code in";
            input.autocomplete = "off";
            input.addEventListener("input", (e) => {
                e.target.value = e.target.value.toUpperCase();
            });
            return input;
        }

        container1.appendChild(createInput("antwoordInput1"));
        container2.appendChild(createInput("antwoordInput2"));
        return;
    }
    if (opdracht.invoerType === "triple") {

        container2.style.display = "flex";
        container3.style.display = "flex";
        
        function createInput(id) {
            const input = document.createElement("input");
            input.type = "text";
            input.id = id;
            input.placeholder = "Voer code in";
            input.autocomplete = "off";
            input.addEventListener("input", (e) => {
                e.target.value = e.target.value.toUpperCase();
            });
            return input;
        }

        container1.appendChild(createInput("antwoordInput1"));
        container2.appendChild(createInput("antwoordInput2"));
        container3.appendChild(createInput("antwoordInput3"));
        return;
    }

    // Standaard: normale tekstinvoer
    if (opdracht.invoerType !== "blokken") {
        const input = document.createElement("input");
        input.type = "text";
        input.id = "antwoordInput1";
        input.placeholder = "Voer antwoord in";
        input.autocomplete = "off";

        container1.appendChild(input);

        input.addEventListener("input", (e) => {
            e.target.value = e.target.value.toUpperCase();
        });

        return;
    }

    // Blokken-invoer
    const aantalBlokken = opdracht.aantalBlokken || 1;
    const isNumeriek = /^\d+$/.test((opdracht.antwoord || "").trim());

    container1.style.setProperty("--aantal-blokken", aantalBlokken);
    container1.style.position = "relative";

    const hiddenInput = document.createElement("input");
    hiddenInput.type = "text";
    hiddenInput.id = "blokkenInput";
    hiddenInput.maxLength = aantalBlokken;
    hiddenInput.autocomplete = "off";
    hiddenInput.spellcheck = false;

    if (isNumeriek) {
        hiddenInput.inputMode = "numeric";
        hiddenInput.pattern = "[0-9]*";
    }

    Object.assign(hiddenInput.style, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        opacity: "0",
        zIndex: "2",
        fontSize: "16px"
    });

    const blokken = [];
    for (let i = 0; i < aantalBlokken; i++) {
        const blok = document.createElement("div");
        blok.classList.add("antwoordBlok");
        blok.style.pointerEvents = "none";
        container1.appendChild(blok);
        blokken.push(blok);
    }

    const updateBlokkenWeergave = () => {
        hiddenInput.value = hiddenInput.value.toUpperCase();
        const chars = hiddenInput.value.split("");
        blokken.forEach((blok, i) => {
            blok.textContent = chars[i] || "";
        });
    };

    hiddenInput.addEventListener("input", updateBlokkenWeergave);
    container1.appendChild(hiddenInput);
    // const aantalBlokken = opdracht.aantalBlokken || 1;

    // // Geef het aantal blokken door aan de CSS
    // container1.style.setProperty("--aantal-blokken", aantalBlokken);

    // for (let i = 0; i < aantalBlokken; i++) {
    //     const input = document.createElement("input");
    //     input.type = "text";
    //     input.classList.add("antwoordBlok");
    //     input.maxLength = 1;
    //     input.autocomplete = "off";

    //     input.addEventListener("input", (e) => {
    //         e.target.value = e.target.value.toUpperCase();
    //         if (e.target.value && i < aantalBlokken - 1) {
    //             const volgendeInput = container1.children[i + 1];
    //             volgendeInput.focus();
    //         }
    //     });

    //     input.addEventListener("keydown", (e) => {
    //         if (e.key === "Backspace" && !e.target.value && i > 0) {
    //             const vorigeInput = container1.children[i - 1];
    //             vorigeInput.focus();
    //             vorigeInput.value = "";
    //         }
    //     });

    //     container1.appendChild(input);
    // }
}


// MEERKEUZE VRAGEN
function laadMeerkeuzeVraag(opdracht) {
    const mcContainer = document.getElementById("MeerkeuzeKleurenCarillon");

    mcContainer.hidden = false;

    const knoppen = [
        document.getElementById("Mk-0"),
        document.getElementById("Mk-1"),
        document.getElementById("Mk-2"),
        document.getElementById("Mk-3")
    ];

    knoppen.forEach(knop => {
        knop.classList.remove("mc-fout", "mc-goed");

        knop.style.pointerEvents = "auto";
        knop.style.opacity = "1";

        knop.removeAttribute("aria-disabled");
        knop.onclick = () => verwerkMeerkeuzeAntwoord(knop, opdracht);
    });
}


// Controleert meerkeuzeantwoord
function verwerkMeerkeuzeAntwoord(knop, opdracht) {

    if (antwoordIsCorrect) {
        return;
    }

    const gekozenAntwoord = knop.textContent.trim().toUpperCase();
    const juisteAntwoord = opdracht.antwoord.trim().toUpperCase();

    // Fout
    if (gekozenAntwoord !== juisteAntwoord) {

        // Voorkom dat dezelfde knop opnieuw aangeklikt wordt
        knop.style.pointerEvents = "none";
        knop.setAttribute("aria-disabled", "true");

        knop.classList.add("mc-fout-tijdelijk");

        foutPogingen++;

        setTimeout(() => {
            knop.classList.remove("mc-fout-tijdelijk");
            knop.classList.add("mc-fout");
        }, 700);

        return;
    }

    // Goed
    antwoordIsCorrect = true;

    knop.classList.add("mc-goed");

    document.querySelectorAll(".Mk-btn").forEach(mcKnop => {
        mcKnop.style.pointerEvents = "none";
        mcKnop.setAttribute("aria-disabled", "true");
    });

    // Fix score
    let punten = 10 - (foutPogingen * 2);
    if (punten < 0) {punten = 0};

    score += punten;

    localStorage.setItem("score", score);
    document.getElementById("scoreDisplay").textContent = String(score).padStart(5, "0");

    correcteAntwoorden++;
    localStorage.setItem("correct", correcteAntwoorden);

    updateProgressBar();

    const xPos = (knop.offsetLeft + knop.offsetWidth / 2) / window.innerWidth;
    const yPos = (knop.offsetTop + knop.offsetHeight / 2) / window.innerHeight;

    confetti({
        particleCount: 50,
        spread: 100,
        startVelocity: 15,
        origin: { x: xPos, y: yPos },
        colors: ['#00F280', '#FFD700', '#8268FF', '#FF5733', '#0091FF'],
        zIndex: 100
    });

    setTimeout(() => {
        volgendeOpdracht();
    }, 1500);
}


// loads mini game specific explanation view
function laadMinigameUitleg() {
    const overlay = document.getElementById("minigameOverlay");
    
    // Grab the text for this specific exercise
    const opdrachtTitel = gameData[team].opdrachten[huidigeOpdracht].naam;
    const uitlegText = gameData[team].opdrachten[huidigeOpdracht].uitleg;
    document.getElementById("minigameOpdrachtTitel").textContent = opdrachtTitel;
    document.getElementById("opdrachtTitel").style.display = "none";
    document.getElementById("minigameUitlegTekst").textContent = uitlegText;
    document.getElementById("uitlegBlok").style.display = "none";
    
    // Show the overlay
    overlay.style.display = "flex";
    
    // Hide the overlay when they click start
    document.getElementById("closeMinigameOverlay").onclick = () => {
        overlay.style.display = "none";
        document.getElementById("openMinigameOverlay").style.display = "block";
        document.getElementById("openMinigameOverlay").onclick = () => {
            document.getElementById("openMinigameOverlay").style.display = "none";
            laadMinigameUitleg();
        };
    };
}

// loads the current exercise and resets all temporary game state
// also initializes any team-specific minigames linked to the exercise
function laadOpdracht() {

    // show the tussenpagina before the exercise (once per exercise)
    const tussenData = gameData[team].opdrachten[huidigeOpdracht].tussenPagina;
    if (tussenData && localStorage.getItem("tussenGezien") !== String(huidigeOpdracht)) {
        toonTussenPagina();
        return;
    }

    const extraContent = document.getElementById("extraContent");

    // clear previous exercise content and reset temporary values
    extraContent.innerHTML = "";
    antwoordIsCorrect = false;

    hintGebruiktPerVraag = 0;
    laatsteHintTijd = 0;
    simon_punten = 0;
    blockly_punten = 0;
    gebruikteHints = [];

    // restore the default template layout
    const uitlegWrapper = document.getElementById("uitlegWrapper");
    if (uitlegWrapper) uitlegWrapper.style.minHeight = "";
    document.getElementById("uitlegBlok").style.display = "block";
    document.getElementById("codeInputContainer1").style.display = "flex";
    document.getElementById("codeInputContainer2").style.display = "none";
    document.getElementById("codeInputContainer3").style.display = "none";
    document.getElementById("actieBtn").style.display = "block";
    document.getElementById("hintBtn").style.display = "block";
    document.getElementById("hintBlocks").style.display = "flex";
    document.getElementById("hintContainer").style.display = "flex";
    document.getElementById("openMinigameOverlay").style.display = "none";
    document.getElementById("minigameOpdrachtTitel").style.display = "none";

    // Reset de meerkeuze-interface
    const MkContainer = document.getElementById("MeerkeuzeKleurenCarillon");
    MkContainer.hidden = true;

    const huidigeOpdrachtData = gameData[team].opdrachten[huidigeOpdracht];
    laadAntwoordInvoer(huidigeOpdrachtData);

    if (huidigeOpdrachtData.type === "Meerkeuze") {
        document.getElementById("codeInputContainer1").style.display = "none";
        document.getElementById("codeInputContainer2").style.display = "none";
        document.getElementById("codeInputContainer3").style.display = "none";
        document.getElementById("actieBtn").style.display = "none";
        laadMeerkeuzeVraag(huidigeOpdrachtData);
    }

    // QR-scanner: standaard invoerveld en controleknop verbergen
    if (team === "programma" && huidigeOpdracht === 0) {
        document.getElementById("codeInputContainer1").style.display = "none";
        document.getElementById("actieBtn").style.display = "none";
    }

    // reset action button state
    const actieBtn = document.getElementById("actieBtn");
    actieBtn.textContent = "Controleer";
    actieBtn.classList.remove("correct-state");
    actieBtn.classList.remove("aandrijving", "programma", "klankbron");

    // reset answer input field
    const antwoordInput1 = document.getElementById("antwoordInput1");
    if (antwoordInput1) {
        antwoordInput1.value = "";
        antwoordInput1.disabled = false;
    }

    // get teamspecific exercise content
    if (team == "aandrijving") {
        laadOpdrachtAandrijving();
    } else if (team == "programma") {
        laadOpdrachtProgramma();
    } else {
        laadopdrachtKlankbron();
    }

    // update header
    toonOpdrachtTitel();

    document.getElementById("teamTitel").textContent = 
        team.charAt(0).toUpperCase() + team.slice(1);
    document.getElementById("opdrachtNummer").textContent =
        "Opdracht " + (huidigeOpdracht + 1) + " van " + (totaal_opdrachten);


    // =================================================
    // MINIGAME PAGES
    // =================================================

    // loading mini-game content from pitch perfect
    if (team === "klankbron" && huidigeOpdracht === 1) {
        // dont show answer input field
        document.getElementById("codeInputContainer1").style.display = "none";
        document.getElementById("actieBtn").style.display = "none";

        fetch("perfect-pitch/toonladder.html")
            .then(res => res.text())
            .then(html => {
                extraContent.innerHTML = `<div class="fullscreen-content">${html}</div>`;

                // loading css
                const link = document.createElement("link");
                link.rel = "stylesheet";
                link.href = "perfect-pitch/toonladder.css";
                document.head.appendChild(link);

                // loding js code
                const script = document.createElement("script");
                script.type = "module";
                script.src = "perfect-pitch/toonladder.js";
                document.body.appendChild(script);

                laadMinigameUitleg()
})
    }

    // update and reset hints and content
    document.getElementById("feedback").textContent = "";
    document.getElementById("scoreDisplay").textContent = String(score).padStart(5, '0');

    foutPogingen = 0;
    opgeslagenHint = "";
    hintGebruiktPerVraag = 0;
    document.getElementById("hintText").textContent = "";

    updateHintBlocks();
    updateProgressBar();
}

// updates exercise title
function toonOpdrachtTitel() {
    const opdracht = gameData[team].opdrachten[huidigeOpdracht];

    const titelElement = document.getElementById("opdrachtTitel");

    if (titelElement && opdracht.naam) {
        titelElement.textContent = opdracht.naam;
    }
}

// handles the main action button. Depending on the current state this checks answers,
// continues after an exercise or exits a transition screen
function verwerkActie() {

    // check if in a page between exercises
    // on the tussenpagina: mark it as seen and start the exercise
    if (zitOpTussenPagina) {
        zitOpTussenPagina = false;
        localStorage.setItem("tussenGezien", huidigeOpdracht);
        laadOpdracht();
        return;
    }

    // if the exercise is already completed move to the next stage of the game
    // exercise already completed: go straight to the next one
    if (antwoordIsCorrect) {
        volgendeOpdracht();
        return;
    }

    // compare input with the correct answer
    const huidigeOpdrachtData = gameData[team].opdrachten[huidigeOpdracht];

    let invoer;

    if (huidigeOpdrachtData.invoerType === "blokken") {
        invoer = document.getElementById("blokkenInput").value
            .toUpperCase()
            .trim();
    }   else if (huidigeOpdrachtData.invoerType === "double") {
        // Verzamel de inhoud van alle drie de invoervelden
        const invoer1 = document.getElementById("antwoordInput1").value.toUpperCase().trim();
        const invoer2 = document.getElementById("antwoordInput2").value.toUpperCase().trim();

        // antwoord moet structuur hebben van "ANTW1-ANTW2-ANTW3"
        invoer = `${invoer1}-${invoer2}`;
    } else if (huidigeOpdrachtData.invoerType === "triple") {
        // Verzamel de inhoud van alle drie de invoervelden
        const invoer1 = document.getElementById("antwoordInput1").value.toUpperCase().trim();
        const invoer2 = document.getElementById("antwoordInput2").value.toUpperCase().trim();
        const invoer3 = document.getElementById("antwoordInput3").value.toUpperCase().trim();

        // antwoord moet structuur hebben van "ANTW1-ANTW2-ANTW3"
        invoer = `${invoer1}-${invoer2}-${invoer3}`;
    } else {
        // Standaard tekstinvoer
        invoer = document.getElementById("antwoordInput1").value
            .toUpperCase()
            .trim();
    }

    let juistAntwoord = huidigeOpdrachtData.antwoord.toUpperCase();

    // when the answer is correct
    if (invoer === juistAntwoord) {
        const actieBtn = document.getElementById("actieBtn");
        actieBtn.textContent = "Goed gedaan!";
        actieBtn.classList.add("feedback-correct");
        actieBtn.disabled = true;

        xPos = (actieBtn.offsetLeft + actieBtn.offsetWidth / 2) / window.innerWidth;
        yPos = (actieBtn.offsetTop + actieBtn.offsetHeight / 2) / window.innerHeight;

        confetti({
        particleCount: 50,
        spread: 100,
        startVelocity: 15,
        origin: { x: xPos, y: yPos },
        colors: ['#00F280', '#FFD700', '#8268FF', '#FF5733', '#0091FF'],
        zIndex: 100
        });
        // document.getElementById("feedback").textContent = "Goed gedaan!";

        // calculate score for this exercise
        let punten = 10 - foutPogingen;
        if (team === "programma" && huidigeOpdracht === 6) {
            punten = window.simon_punten
        } else if (team === "programma" && huidigeOpdracht === 4) {
            punten = window.blockly_punten || 0;
        }
        if (punten < 0) punten = 0;

        // store updated score and progress
        score += punten;
        localStorage.setItem("score", score);
        document.getElementById("scoreDisplay").textContent = String(score).padStart(5, '0');

        correcteAntwoorden++;
        localStorage.setItem("correct", correcteAntwoorden);
        updateProgressBar();

        antwoordIsCorrect = true;
        // document.getElementById("antwoordInput1").disabled = true;
        // update button state for continuing
        
        setTimeout(() => {
            actieBtn.classList.remove("feedback-correct");
            if (huidigeOpdracht === totaal_opdrachten - 1) {
                actieBtn.textContent = "Ga verder";
            } else {
                actieBtn.textContent = "Naar de volgende opdracht";
            }
        
            actieBtn.classList.add("correct-state");
            actieBtn.classList.add(team);
            actieBtn.disabled = false;

        }, 1500);
        

        // Disable the answer input after a correct answer
        if (huidigeOpdrachtData.invoerType === "blokken") {
        document.getElementById("blokkenInput").disabled = true;
        } else if (huidigeOpdrachtData.invoerType === "double") {
            //Disable both double inputs
            document.getElementById("antwoordInput1").disabled = true;
            document.getElementById("antwoordInput2").disabled = true;
        } else if (huidigeOpdrachtData.invoerType === "triple") {
            // Disable all 3 GearCode inputs
            document.getElementById("antwoordInput1").disabled = true;
            document.getElementById("antwoordInput2").disabled = true;
            document.getElementById("antwoordInput3").disabled = true;
        } else {
            document.getElementById("antwoordInput1").disabled = true;
        }
    }
     else { 
        // when the answer is wrong, show feedback and increase penalty
        const actieBtn = document.getElementById("actieBtn");
        actieBtn.textContent = "Onjuist, probeer opnieuw.";
        actieBtn.classList.add("feedback-incorrect");
        actieBtn.disabled = true;
        //document.getElementById("feedback").textContent = "Onjuist, probeer opnieuw.";

        foutPogingen++;

        setTimeout(() => {
            actieBtn.textContent = "Controleer";
            actieBtn.classList.remove("feedback-incorrect");
            actieBtn.disabled = false;
        }, 1500);
    }
}

// moves the game to the next exercise
// when all exercises are completed, it moves to the end
function volgendeOpdracht() {

    huidigeOpdracht++;

    localStorage.setItem("opdracht", huidigeOpdracht);

    if (huidigeOpdracht < totaal_opdrachten) {
        laadOpdracht();
    } else {
        window.location.href =
            "uitleg/uitleg.html?type=einde&team=" + team;
    }
}

// shows the transition page between exercises with text and the bonus questions, 
// depending on team and exercise
function toonTussenPagina() {
    document.getElementById("openMinigameOverlay").style.display = "none";
    document.getElementById("minigameOpdrachtTitel").style.display = "none";
    document.getElementById("opdrachtTitel").style.display = "block";
    document.getElementById("MeerkeuzeKleurenCarillon").hidden = true;

    const data = gameData[team].opdrachten[huidigeOpdracht].tussenPagina;
    if (!data) return;                  // laadOpdracht already checks this

    initHeader();                       // update "Opdracht X van Y" and score
    updateProgressBar();

    document.getElementById("opdrachtTitel").textContent = "Voor je begint";  // was "Voor de volgende opdracht"

    zitOpTussenPagina = true;

    document.getElementById("uitlegBlok").style.display = "block";
    document.getElementById("uitlegTekst").textContent = data.tekst;
    document.getElementById("extraContent").innerHTML = `
    <div class="tussenBonusBlok">
        <h3 class="bonusTitel">Wist je dat...</h3>
        ${(data.bonus || []).map(vraag => `
            <div class="bonusPreview">
                <p>${vraag.hint}</p>
            </div>
        `).join("")}
    </div>
`;

    const actieBtn = document.getElementById("actieBtn");
    actieBtn.classList.remove("aandrijving", "programma", "klankbron");
    actieBtn.classList.add("correct-state");
    actieBtn.disabled = false;

    document.getElementById("codeInputContainer1").style.display = "none";
    document.getElementById("codeInputContainer2").style.display = "none";
    document.getElementById("codeInputContainer3").style.display = "none";
    document.getElementById("feedback").textContent = "";
    actieBtn.style.display = "block";
    actieBtn.textContent = "Start opdracht";   // was "Volgende opdracht"
    document.getElementById("hintContainer").style.display = "none";
}



// =================================================
// TEAM SPECIFIC LOGIC
// =================================================
// -----------------AANDRIJVING---------------------
// =================================================

window.hefboomKlaar = function(punten) {
    score += punten;
    localStorage.setItem("score", score);
    document.getElementById("scoreDisplay").textContent = String(score).padStart(5, '0');

    correcteAntwoorden++;
    localStorage.setItem("correct", correcteAntwoorden);
    updateProgressBar();

    antwoordIsCorrect = true;
    verwerkActie();
};



// loads the correct minigame depending for this team
function laadOpdrachtAandrijving() {
    switch (huidigeOpdracht) {
        case 1:
            inladenTruthLieElementen();
            break;
        case 4:
            hefboomGame();
            break;
        default:
            document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;
    }
}


// =========== AANDRIJVING MINI-GAMES ============== \\

// loads the lever minigame and injects its HTML, CSS and JavaScript into the page
function hefboomGame() {

    if (team !== "presentatie") {
        document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;
    }

    document.getElementById("codeInputContainer1").style.display = "none";
    document.getElementById("actieBtn").style.display = "none";
    document.getElementById("hintContainer").style.display = "none";

    const extraContent = document.getElementById("extraContent");

    // get the minigame
    fetch("HefboomCompleet/hefboom.html")
        .then(res => res.text())
        .then(html => {

            extraContent.innerHTML =
                `<div class="fullscreen-content">${html}</div>`;

            // get the css
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = "HefboomCompleet/hefboom.css";
            document.head.appendChild(link);

            // get the script
            const script = document.createElement("script");
            script.src = "HefboomCompleet/hefboom.js";
            document.body.appendChild(script);

            laadMinigameUitleg()
        });
}

// loads the blockly programming minigame
// the blockly libraries and custom game script are loaded in sequence.
function blockly() {

    // hide defult controls while the minigame is active
    document.getElementById("codeInputContainer1").style.display = "none";
    document.getElementById("actieBtn").style.display = "none";

    if (
        team !== "presentatie" &&
        gameData[team]
    ) {
        document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;
    }
    // document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;

    // get blockly
    fetch("blockly/blockly.html")
        .then(res => res.text())
        .then(html => {
            extraContent.innerHTML = `<div class="fullscreen-content">${html}</div>`;
            // get blockly styling
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = "blockly/blockly.css";
            document.head.appendChild(link);

            // get blockly core library
            const blocklyScript = document.createElement("script");
            blocklyScript.src = "blockly/blockly.min.js";


            blocklyScript.onload = () => {

                // load blockly JavaScript generator
                const jsScript = document.createElement("script");
                jsScript.src = "blockly/javascript_compressed.js";

                jsScript.onload = () => {

                    // load custom game logic
                    const gameScript = document.createElement("script");
                    gameScript.src = "blockly/blockscript.js";

                    // start blockly after everything is loaded
                    gameScript.onload = () => {
                        if (typeof initBlockly === "function") {
                            initBlockly();
                        }
                    };

                    document.body.appendChild(gameScript);
                };

                document.body.appendChild(jsScript);
            };
            laadMinigameUitleg()
            document.body.appendChild(blocklyScript);
        });
}

// loads the SimonSays minigame and hides the standard exercise interface.
function simon_says() {

    // hide the standard interface
    document.getElementById("uitlegBlok").style.display = "none";
    document.getElementById("codeInputContainer1").style.display = "none";
    document.getElementById("actieBtn").style.display = "none";
    document.getElementById("hintBtn").style.display = "none";
    document.getElementById("hintBlocks").style.display = "none";

    // get SimonSays
    fetch("simon-says/simon.html")
            .then(res => res.text())
            .then(html => {
                extraContent.innerHTML = `<div class="fullscreen-content">${html}</div>`;

                // get the minigame css
                const link = document.createElement("link");
                link.rel = "stylesheet";
                link.href = "simon-says/simon.css";
                document.head.appendChild(link);

                // get the minigame script
                const script = document.createElement("script");
                script.src = "simon-says/simon.js";
                document.body.appendChild(script);

                laadMinigameUitleg()
            });
}



// =================================================
// -------------------PROGRAMMA---------------------
// =================================================


// loads the correct minigame for this team, simonsays is currently not used 
// but will be used in the future
function laadOpdrachtProgramma() {
    switch (huidigeOpdracht) {

        case 0:
            qrScannerOpdracht();
            break;

        case 2:
            blockly();
            break;

        case 3:
            AudioOpdracht();
            break;

        case 4:
            inladenTruthLieElementen();
            break;

        case 6:
            simon_says();
            break;

        default:
            document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;
    }
}


// ============ PROGRAMMA MINI-GAMES ============== \\


function qrScannerOpdracht() {

    document.getElementById("uitlegTekst").textContent =
        gameData[team].opdrachten[huidigeOpdracht].uitleg;

    const extraContent =
        document.getElementById("extraContent");

    extraContent.innerHTML = `
        <button id="startQRScanBtn">
            Scan QR-code
        </button>
    `;

    document
        .getElementById("startQRScanBtn")
        .addEventListener("click", laadQRScanner);
}


function laadQRScanner() {

    const extraContent =
        document.getElementById("extraContent");

    // =================================================
    // SCANNER HTML LADEN
    // =================================================

    fetch("QRScanner/qrScannerFragment.html")
        .then(res => res.text())
        .then(html => {

            extraContent.innerHTML = `
                <div class="fullscreen-content">
                    ${html}
                </div>
            `;


            // =================================================
            // QR SCANNER CSS LADEN
            // =================================================

            if (!document.getElementById("qrScannerCSS")) {

                const link = document.createElement("link");

                link.id = "qrScannerCSS";
                link.rel = "stylesheet";
                link.href = "QRScanner/qrScanner.css";

                document.head.appendChild(link);
            }


            // =================================================
            // jsQR LADEN
            // =================================================

            function laadQrLibrary() {

                return new Promise((resolve, reject) => {

                    // jsQR is al geladen
                    if (typeof jsQR !== "undefined") {

                        resolve();
                        return;
                    }


                    // jsQR script aanmaken
                    const script =
                        document.createElement("script");

                    script.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js";

                    script.onload = () => {

                        resolve();

                    };

                    script.onerror = () => {

                        reject(
                            new Error(
                                "jsQR kon niet worden geladen."
                            )
                        );

                    };

                    document.body.appendChild(script);

                });

            }


            // =================================================
            // QR SCANNER JS LADEN
            // =================================================

            function laadQrScannerScript() {

                return new Promise((resolve, reject) => {

                    // qrScanner.js is al geladen
                    if (document.getElementById("qrScannerJS")) {

                        resolve();
                        return;
                    }

                    const script = document.createElement("script");
                    script.id = "qrScannerJS";
                    script.src = "QRScanner/qrScanner.js";

                    script.onload = () => {

                        resolve();

                    };

                    script.onerror = () => {

                        reject(
                            new Error(
                                "qrScanner.js kon niet worden geladen."
                            )
                        );

                    };

                    document.body.appendChild(script);

                });

            }


            // =================================================
            // ALLES IN DE JUISTE VOLGORDE STARTEN
            // =================================================

            laadQrLibrary()

                .then(() => {

                    return laadQrScannerScript();

                })

                .then(() => {

                    startQRScanner("opdracht");

                })

                .catch(error => {

                    console.error(
                        "QR-scanner kon niet worden gestart:",
                        error
                    );

                });

        })

        .catch(error => {

            console.error(
                "QR-scanner HTML kon niet worden geladen:",
                error
            );

        });

}

// handles scanned qr-odes and checks if the scanned value is correct.
window.handleQRCode = function(qrData) {

    const juisteCode =
        gameData[team].opdrachten[huidigeOpdracht].antwoord
            .toLowerCase()
            .trim();

    // if the correct code is scanned
    if (qrData === juisteCode) {

        document.getElementById("feedback").textContent =
            "QR-code correct gescand!";

        // Punten toevoegen
        score += 10;
        localStorage.setItem("score", score);

        correcteAntwoorden++;
        localStorage.setItem("correct", correcteAntwoorden);

        antwoordIsCorrect = true;

        // Toon kort dat de QR-code correct was
        const actieBtn = document.getElementById("actieBtn");

        actieBtn.textContent = "Correct!";
        actieBtn.classList.add("correct-state");
        actieBtn.classList.add(team);

        // Automatisch naar de volgende opdracht
        setTimeout(() => {
            volgendeOpdracht();
        }, 1000);

        return true;
    } 
};



// =================================================
// -------------------KLANKBRON---------------------
// =================================================


// loads the correct minigame for this team
function laadopdrachtKlankbron() {
    switch (huidigeOpdracht) {
        case 2:
            soundMatchGame();
            break;
        
        case 3:
            AudioOpdracht();
            break;

        case 5:
            laadPatsBoemOpdracht();
            break;

        case 6:
            document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;
            const wilhelmus = document.getElementById("extraContent");

            wilhelmus.innerHTML = `
                <img
                    src="Wilhelmus kleurcode.png"
                    alt="Kleuren Carillon"
                    class="carillon-afbeelding"
                >
            `;
            break;

        default:
            document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;
    }
}


// ============ KLANKBRON MINI-GAMES ============== \\
// loads the SoundMatch minigame
function soundMatchGame() {

    // hide the default controls, the minigame has its own button
    document.getElementById("codeInputContainer1").style.display = "none";
    document.getElementById("actieBtn").style.display = "none";
    document.getElementById("hintContainer").style.display = "none";

    const uitlegWrapper = document.getElementById("uitlegWrapper");
    if (uitlegWrapper) uitlegWrapper.style.minHeight = "0"; // make room for the game

    document.getElementById("uitlegTekst").textContent =
        gameData[team].opdrachten[huidigeOpdracht].uitleg;

    const extraContent = document.getElementById("extraContent");

    fetch("soundmatch/soundmatch.html")
        .then(res => res.text())
        .then(html => {
            extraContent.innerHTML = `<div class="fullscreen-content">${html}</div>`;

            laadMinigameUitleg(); // same instruction overlay as the other minigames

            // start once CSS is loaded (so measurements are correct),
            // load the script only the first time
            const start = () => {
                if (typeof window.initSoundMatch === "function") {
                    window.initSoundMatch();
                    return;
                }
                const script = document.createElement("script");
                script.src = "soundmatch/soundmatch.js";
                script.onload = () => window.initSoundMatch();
                document.body.appendChild(script);
            };

            if (document.getElementById("soundMatchCSS")) {
                start();
                return;
            }

            const link = document.createElement("link");
            link.id = "soundMatchCSS";
            link.rel = "stylesheet";
            link.href = "soundmatch/soundmatch.css";
            link.onload = start;
            link.onerror = start;
            document.head.appendChild(link);
        });
}

// called by soundmatch.js when all rounds are done: 2 points per correct instrument (max 10)
window.soundMatchKlaar = function(punten) {
    score += punten;
    localStorage.setItem("score", score);
    document.getElementById("scoreDisplay").textContent = String(score).padStart(5, '0');

    correcteAntwoorden++;
    localStorage.setItem("correct", correcteAntwoorden);
    updateProgressBar();

    antwoordIsCorrect = true;
    verwerkActie(); // goes to the transition page / next exercise
};


// Fruiten en noten + programma audio opdracht
function AudioOpdracht() {

    document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;

    const extraContent = document.getElementById("extraContent");

    let audioBestand = "";

    if (team === "klankbron") {
        audioBestand = "Fruit en Noten - 136 code.mp3";
    }

    else if (team === "programma") {
        // hier moet nog audio komen
        audioBestand = "";
    }


    extraContent.innerHTML = `
        <div class="audio-opdracht">
            <button 
                id="audioPlayBtn" 
                class="audio-play-btn"
                type="button"
                disabled
            >
                ▶ Play
            </button>

            <audio id="audioFragment" preload="none">
                <source src="${audioBestand}" type="audio/mpeg">
                Je browser ondersteunt geen audio.
            </audio>
        </div>
    `;

    const audio = document.getElementById("audioFragment");
    const playBtn = document.getElementById("audioPlayBtn");

    if (audioBestand) {playBtn.disabled = false};

    playBtn.addEventListener("click", () => {

        if (audio.paused) {
            audio.play();
            playBtn.textContent = "⏸ Pauzeer audio";
        } else {
            audio.pause();
            playBtn.textContent = "▶ Speel audiofragment";
        }

    });

    audio.addEventListener("ended", () => {
        playBtn.textContent = "▶ Play";
    });
}

// Loads the elements necessary for the Truth Lie minigame. Elements from the standard template will be hidden.
function inladenTruthLieElementen() {

    truthLieMaxVragen = truthLieVragen[team].length;
    truthLieCorrect = Array(truthLieMaxVragen).fill(false);
    truthLieProgress = parseInt(localStorage.getItem("truthLieProgress")) || 0;
    foutPogingen = parseInt(localStorage.getItem("truthLieFouten")) || 0;

    let savedCorrect = localStorage.getItem("truthLieCorrect");
    if (savedCorrect) {
        truthLieCorrect = JSON.parse(savedCorrect);
    }

    document.getElementById("codeInputContainer1").style.display = "none";
    document.getElementById("actieBtn").style.display = "none";
    document.getElementById("hintContainer").style.display = "none";
    document.getElementById("truth-lie-div").hidden = false;
    document.getElementById("truth-lie-ja").hidden = false;
    document.getElementById("truth-lie-nee").hidden = false;
    document.getElementById("truth-lie-answer-container").style.display = "flex";

    const truthLieChips = getTruthLieChips();

    for (let i = 0; i < truthLieProgress; i++) {
        
        truthLieChips[i].classList.add("filling");
        let juistAntwoord = truthLieVragen[team][i].antwoord;
        let gekozenAntwoord = truthLieCorrect[i] ? juistAntwoord : !juistAntwoord;
        truthLieChips[i].textContent = gekozenAntwoord ? "1" : "0";
    }

    if (truthLieProgress >= truthLieMaxVragen) {
        document.getElementById("uitlegTekst").textContent = "Je hebt alle vragen beantwoord! Je hebt 0 goed...";
        document.getElementById("truth-lie-next").disabled = true;
        document.getElementById("truth-lie-next").style.opacity = 0.5;
        document.getElementById("truth-lie-next").hidden = false

        document.getElementById("truth-lie-ja").style.display = "none";
        document.getElementById("truth-lie-nee").style.display = "none";
        showTruthLieScore();
    } else {
        document.getElementById("uitlegTekst").textContent = truthLieVragen[team][truthLieProgress].vraag;
    }

    for (let i = 1; i <= 8; i++) {
        const chip = document.getElementById(`truth-lie-Q${i}`);
        if (chip) chip.style.display = i <= truthLieMaxVragen ? "" : "none";
    }
}


// Determines if the user correctly answered the truth lie question.
function verwerkTruthLie(isCorrect) {
    const clickedBtn = isCorrect ? document.getElementById("truth-lie-ja") : document.getElementById("truth-lie-nee");
    clickedBtn.classList.add("animate-pop");

    setTimeout(() => {
        clickedBtn.classList.remove("animate-pop");
    }, 300);

    updateTruthLieChip(isCorrect);
    if (isCorrect == truthLieVragen[team][truthLieProgress].antwoord) {
        truthLieCorrect[truthLieProgress] = true;
    } 
    else {
        truthLieCorrect[truthLieProgress] = false;
        foutPogingen += 1;
    }

    localStorage.setItem("truthLieFouten", foutPogingen);
    localStorage.setItem("truthLieCorrect", JSON.stringify(truthLieCorrect));

    document.getElementById("truth-lie-ja").disabled = true;
    document.getElementById("truth-lie-ja").style.opacity = 0.5;
    document.getElementById("truth-lie-nee").disabled = true;
    document.getElementById("truth-lie-nee").style.opacity = 0.5;

    updateTruthLie();
}

function updateTruthLieChip(isCorrect) {
    const truthLieChips = getTruthLieChips();

    truthLieChips[truthLieProgress].textContent = isCorrect ? "1" : "0";
    truthLieChips[truthLieProgress].classList.add("filling");
}

// Updates progress within the truth lie minigame.
// If the end of the game is reached: 
// - The user's score is updated, 
// - Truth lie elements are hidden, 
// - Template elements are reloaded
function updateTruthLie() {
    truthLieProgress++;
    localStorage.setItem("truthLieProgress", truthLieProgress);

    if (truthLieProgress == truthLieMaxVragen) {
        document.getElementById("uitlegTekst").textContent = "Je hebt alle vragen beantwoord! Je hebt 0 goed...";
        document.getElementById("truth-lie-next").disabled = true;
        document.getElementById("truth-lie-next").style.opacity = 0.5;
        document.getElementById("truth-lie-next").hidden = false

        document.getElementById("truth-lie-ja").style.display = "none";
        document.getElementById("truth-lie-nee").style.display = "none";
        showTruthLieScore();

    }
    else {
        document.getElementById("uitlegTekst").textContent = truthLieVragen[team][truthLieProgress].vraag;
        setTimeout(() => {
        document.getElementById("truth-lie-ja").disabled = false;
        document.getElementById("truth-lie-ja").style.opacity = 1;
        document.getElementById("truth-lie-nee").disabled = false;
        document.getElementById("truth-lie-nee").style.opacity = 1;
        }, 2000);
    }
}

function showTruthLieScore() {
    const truthLieChips = getTruthLieChips();
    var correct = 0
    for (let i = 0; i < truthLieMaxVragen; i++) {
        setTimeout(() => {

            if (truthLieCorrect[i]) {
                correct++;
                correctAnswer(truthLieChips[i]);
                document.getElementById("uitlegTekst").textContent = "Je hebt alle vragen beantwoord! Je hebt " + correct + " goed!";
            } else {
                truthLieChips[i].classList.add('filling-red');
            }
        }, 1000 + 1000 * i);
    }
    setTimeout(() => {
        document.getElementById("truth-lie-next").style.opacity = 1;
        document.getElementById("truth-lie-next").disabled = false;
    }, 1500 + 1000 * truthLieMaxVragen);
}

function correctAnswer(chipElement) {
  chipElement.classList.add('filling-green');
  const rect = chipElement.getBoundingClientRect();
  const xPos = (rect.left + (rect.width / 2)) / window.innerWidth;
  const yPos = (rect.top + (rect.height / 2)) / window.innerHeight;

  confetti({
        particleCount: 50,
        spread: 100,
        startVelocity: 15,
        origin: { x: xPos, y: yPos },
        colors: ['#00F280', '#FFD700', '#8268FF', '#FF5733', '#0091FF'],
        zIndex: 100
    });
}

function endTruthLie() { //restore original template
    document.getElementById("codeInputContainer1").style.display = "";
    document.getElementById("hintContainer").style.display = "";
    document.getElementById("actieBtn").style.display = "block";
    document.getElementById("truth-lie-div").style.display = "none";
    document.getElementById("truth-lie-answer-container").style.display = "none";
    foutPogingen = 0
    for (let i = 0; i < truthLieMaxVragen; i++) {
        if (!truthLieCorrect[i]){
            foutPogingen++;
        }
    }

    //aantal fouten {0, 1, 2, 3, 4, 5, 6} geeft zoveel punten: {10, 9, 8, 6, 4, 2, 0}
    let punten = 10;
    if (foutPogingen == 0 || foutPogingen == 1) {
        punten = punten - foutPogingen;
    } else {
        punten = punten - (foutPogingen-1) * 2;
    }

    if (punten < 0) {
        punten = 0;
    }
    score += punten;
    localStorage.setItem("score", score);
    correcteAntwoorden++;
    localStorage.setItem("correct", correcteAntwoorden);
    localStorage.removeItem("truthLieProgress");
    localStorage.removeItem("truthLieFouten");
    localStorage.removeItem("truthLieCorrect");

    antwoordIsCorrect = true;
    verwerkActie();
}

function laadPatsBoemOpdracht() {
    document.getElementById("codeInputContainer1").style.display = "none";

    document.getElementById("uitlegTekst").textContent = gameData[team].opdrachten[huidigeOpdracht].uitleg;

    const extraContent = document.getElementById("extraContent");

    fetch("PatsBoem/patsboem.html")
        .then(res => res.text())
        .then(html => {
            extraContent.innerHTML = html;

            if (!document.getElementById("patsboemCSS")) {
                const link = document.createElement("link");
                link.id = "patsboemCSS";
                link.rel = "stylesheet";
                link.href = "PatsBoem/patsboem.css";
                document.head.appendChild(link);
            }

            if (!document.getElementById("patsboemJS")) {
                const script = document.createElement("script");
                script.id = "patsboemJS";
                script.src = "PatsBoem/patsboem.js";
                document.body.appendChild(script);
            } else {
                if (typeof resetPatsBoem === "function") {
                    resetPatsBoem();
                }
            }
        });
}


// =================================================
// UI SYSTEMS
// =================================================
// ----------------PROGRESS BAR---------------------
// =================================================



// updates the progresbar based on the exercise
function updateProgressBar() {
    const percentage = (correcteAntwoorden / totaal_opdrachten) * 100;
    document.getElementById("progressBar").style.width = percentage + "%";
}


// =================================================
// ----------------HINTS SYSTEM---------------------
// =================================================

// opens the hint popup and handles hint availability, cooldowns 
// and confirmation before using a hint
// opens the hint popup and handles hint availability, cooldowns
// and confirmation before using a hint
function geefHint() {

    const overlay = document.getElementById("hintOverlay");
    const modalText = document.getElementById("hintModalText");
    const hintTitle = document.getElementById("hintTitle");
    const actions = document.getElementById("hintActions");

    hintTitle.style.display = "block";
    hintTitle.textContent = "Hint";

    const huidigeTijd = Math.floor(Date.now() / 1000);

    // still in the cooldown period: show the countdown
    if (laatsteHintTijd !== 0 && huidigeTijd - laatsteHintTijd < hintCooldown) {

        overlay.style.display = "flex";
        actions.style.display = "none";
        modalText.innerHTML = "";

        // prevent multiple countdown timers from running
        if (hintInterval) clearInterval(hintInterval);

        const tick = () => {

            // popup was closed during the countdown: stop, don't reopen it
            if (overlay.style.display === "none") {
                clearInterval(hintInterval);
                return;
            }

            const nu = Math.floor(Date.now() / 1000);
            const resterend = hintCooldown - (nu - laatsteHintTijd);

            // cooldown over: go straight to the confirmation
            if (resterend <= 0) {
                clearInterval(hintInterval);
                toonHintBevestiging();
                return;
            }

            const minuten = Math.floor(resterend / 60);
            let seconden = resterend % 60;
            if (seconden < 10) seconden = "0" + seconden;

            let vorigeHintsHTML = "";
            if (gebruikteHints.length > 0) {
                vorigeHintsHTML = "<br><br><strong>Vorige hints:</strong><ul>";
                gebruikteHints.forEach((hint) => {
                    vorigeHintsHTML += `<li>${hint}</li>`;
                });
                vorigeHintsHTML += "</ul>";
            }

            modalText.innerHTML =
                `Wacht nog <strong>${minuten}:${seconden}</strong> voor een nieuwe hint.` +
                vorigeHintsHTML;
        };

        hintInterval = setInterval(tick, 1000);
        tick();   // run once right away so the popup isn't empty for a second
        return;
    }

    toonHintBevestiging();
}

// shows the "are you sure?" step, or the "all hints used" message
function toonHintBevestiging() {

    const overlay = document.getElementById("hintOverlay");
    const modalText = document.getElementById("hintModalText");
    const actions = document.getElementById("hintActions");

    // prevent using more than the maximum number of hints
    if (hintGebruiktPerVraag >= maxHints) {
        actions.style.display = "none";
        modalText.textContent = "Je hebt alle hints gebruikt.";
        overlay.style.display = "flex";
        return;
    }

    modalText.textContent = "Weet je zeker dat je een hint wilt gebruiken?";
    actions.style.display = "flex";
    overlay.style.display = "flex";

    document.getElementById("confirmHint").onclick = () => {
        actions.style.display = "none";
        gebruikHint();
    };

    document.getElementById("cancelHint").onclick = () => {
        actions.style.display = "none";
        overlay.style.display = "none";
    };
}

// updates the UI hint indicators to show how many hints have been used
function updateHintBlocks() {
    const blocks = document.querySelectorAll("#hintBlocks .hintBlock");

    blocks.forEach((block, index) => {
        if (index < hintGebruiktPerVraag) {
            block.classList.add("used");
        } else {
            block.classList.remove("used");
        }
    });
}

// uses a hint, retrieves the correct hint text,
// updates cooldown data and applies the score penalty
function gebruikHint() {

    const overlay = document.getElementById("hintOverlay");
    const modalText = document.getElementById("hintModalText");

    const huidigeTijd = Math.floor(Date.now() / 1000);

    // register the hint usage and start the cooldown timer
    hintGebruiktPerVraag++;
    laatsteHintTijd = huidigeTijd;

    const opdracht = gameData[team].opdrachten[huidigeOpdracht];

    // select the right hint
    if (hintGebruiktPerVraag === 1) {
        tekst = opdracht.hints[0];
    }
    else if (hintGebruiktPerVraag === 2) {
        tekst = opdracht.hints[1];
    }
    else if (hintGebruiktPerVraag === 3) {
        tekst = "Code: " + opdracht.antwoord;
    }

    // store the hint to show later and reduce total achievable points
    gebruikteHints.push(tekst);

    modalText.innerHTML = `<ul><li>${tekst}</li></ul>`;

    foutPogingen += 5;

    updateHintBlocks();
}

// the functionality for closing the hint popup
document.addEventListener("DOMContentLoaded", function() {

    const closeBtn = document.getElementById("closeHint");
    const overlay = document.getElementById("hintOverlay");

    if (closeBtn && overlay) {
        closeBtn.addEventListener("click", function() {
            overlay.style.display = "none";
        });

        overlay.addEventListener("click", function(e) {
            if (e.target === overlay) {
                overlay.style.display = "none";
            }
        });
    }
});


// =================================================
// ------------BONUS QUESTION SYSTEM----------------
// =================================================

// Opens the bonus question popup and displays all bonus questions
function toonBonusPopup() {

    const overlay = document.getElementById("bonusOverlay");
    const lijst = document.getElementById("bonusLijst");

    lijst.innerHTML = "";

    // show an explanation when no bonus questions have been unlocked yet
    // if (verzameldeBonusVragen.length === 0) {
    //     lijst.innerHTML = `
    //         <div class="bonusLeeg">
    //             <p>Hier vind je zo de bonus vragen, als je goed op let krijg je misschien hier en daar zelfs wel een hint.</p>
    //         </div>
    //     `;

    //     overlay.style.display = "flex";
    //     return;
    // }

    // generate a block for each collected bonus question
    verzameldeBonusVragen.forEach((bonus, index) => {

        lijst.innerHTML += `
            <div class="bonusVraagBlok">

                <p>${bonus.vraag}</p>

                ${
                    bonus.gehaald
                    ? `
                        <div class="bonusCorrectRow bonus-correct">
                            <span class="bonusAntwoord">
                                ${bonus.antwoord}
                            </span>

                            <span class="bonusPunten">
                                +3
                            </span>
                        </div>
                    `
                    : `
                        <input
                            type="text"
                            id="bonusInput${index}"
                            value="${bonus.invoer || ''}"
                            oninput="verzamelBonusInvoer(${index})"
                            onkeydown="if(event.key === 'Enter') {
                                event.preventDefault();
                                event.stopPropagation();
                                controleerBonus(${index});
                            }"
                        >

                        <button onclick="controleerBonus(${index})">
                            Controleer
                        </button>

                        <p
                            id="bonusFeedback${index}"
                            class="${bonus.fout ? 'bonus-feedback-fout' : ''}"
                        >${bonus.fout ? "Onjuist" : ""}</p>
                    `
                }

            </div>
        `;
    });

    overlay.style.display = "flex";
}


// Beweaart huidige bonus antwoord
function verzamelBonusInvoer(index) {

    const input = document.getElementById(`bonusInput${index}`);

    verzameldeBonusVragen[index].invoer = input.value;

    localStorage.setItem("bonusVragen", JSON.stringify(verzameldeBonusVragen));
}

// Controleert het antwoord op een bonusvraag
// en geeft bonuspunten wanneer het antwoord goed is
function controleerBonus(index) {

    const bonus = verzameldeBonusVragen[index];

    if (bonus.gehaald) return;

    const input = document.getElementById(`bonusInput${index}`);
    const invoer = input.value.trim().toUpperCase();

    // Goed antwoord
    if (invoer === bonus.antwoord.trim().toUpperCase()) {

        bonus.gehaald = true;
        score += 3;
        localStorage.setItem("score", score);

        document.getElementById("scoreDisplay").textContent = String(score).padStart(5, '0');

        const bonusBlok = input.parentElement;
        const knop = bonusBlok.querySelector("button");

        // Vervang het invoerveld door het juiste antwoord
        bonusBlok.innerHTML = `
            <p>${bonus.vraag}</p>

            <div class="bonusCorrectRow bonus-correct ${team}">
                <span class="bonusAntwoord">
                    ${bonus.antwoord}
                </span>

                <span class="bonusPunten">
                    +3
                </span>
            </div>
        `;


        localStorage.setItem("bonusVragen", JSON.stringify(verzameldeBonusVragen));

        // Confetti
        const rect = bonusBlok.getBoundingClientRect();
        const xPos = (rect.left + rect.width / 2) / window.innerWidth;
        const yPos = (rect.top + rect.height / 2) / window.innerHeight;

        confetti({
            particleCount: 50,
            spread: 100,
            startVelocity: 15,
            origin: { x: xPos, y: yPos },
            colors: ['#00F280', '#FFD700', '#8268FF', '#FF5733', '#0091FF'],
            zIndex: 1000
        });

    } else {
        // Fout antwoord
        input.classList.remove("bonus-fout");
        void input.offsetWidth;
        input.classList.add("bonus-fout")

        verzameldeBonusVragen[index].fout = true;

        localStorage.setItem("bonusVragen", JSON.stringify(verzameldeBonusVragen));
        document.getElementById(`bonusFeedback${index}`).textContent = "Onjuist";

        setTimeout(() => {input.classList.remove("bonus-fout")}, 600);
    }
}

// the functionality for closing the bonus question popup
document.addEventListener("DOMContentLoaded", function() {

    const closeBonus = document.getElementById("closeBonus");
    const bonusOverlay = document.getElementById("bonusOverlay");

    if (closeBonus && bonusOverlay) {

        closeBonus.addEventListener("click", () => {
            bonusOverlay.style.display = "none";
        });

        bonusOverlay.addEventListener("click", (e) => {
            if (e.target === bonusOverlay) {
                bonusOverlay.style.display = "none";
            }
        });
    }
});



// =================================================
// NEW TEAM CODES
// =================================================
const ALPHABET = "0123456789BCDFGHJKLMNPQRSTVWXYZ+-";
const BASE = 33n;
const SECRET_KEY = 0x8F3B9A2Cn; 
const TEAM_IDS = {
    "programma": 1,
    "klankbron": 2,
    "aandrijving": 3
};

// Initializes the team code page and generates the player's own code
if (window.location.pathname.includes("codes.html")) {

    const team = localStorage.getItem("team");
    const alleTeams = ["aandrijving", "programma", "klankbron"];
    const andereTeams = alleTeams.filter(t => t !== team);

    const currentScore = parseInt(localStorage.getItem("score")) || 0;
    const currentSeconds = parseInt(localStorage.getItem("totalSeconds")) || 0;
    const myTeamId = TEAM_IDS[team] || 0;

    localStorage.setItem(`team_${team}_score`, currentScore);
    localStorage.setItem(`team_${team}_time`, currentSeconds);

    const scoreDisplay = document.getElementById("scoreDisplay");
    if (scoreDisplay) {
        scoreDisplay.textContent = String(currentScore).padStart(5, '0');
    }

    document.getElementById("eigenTeamBlok").classList.add(team);
    document.getElementById("team2Blok").classList.add(andereTeams[0]);
    document.getElementById("team3Blok").classList.add(andereTeams[1]);

    document.getElementById("eigenTeamTitel").textContent = "Team: " + team;
    
    try {
        const myCode = generateTeamCode(myTeamId, currentScore, currentSeconds);
        document.getElementById("eigenCode").textContent = "Jullie code: " + myCode;
    } catch (e) {
        document.getElementById("eigenCode").textContent = "Fout bij genereren code.";
        console.error(e);
    }

    document.getElementById("team2Naam").textContent = "Team: " + andereTeams[0];
    document.getElementById("team3Naam").textContent = "Team: " + andereTeams[1];

    document.getElementById("team2Input").addEventListener("input", (e) => {
        e.target.value = e.target.value.toUpperCase();
    });

    document.getElementById("team3Input").addEventListener("input", (e) => {
        e.target.value = e.target.value.toUpperCase();
    });
}

function controleerCode(index) {

    const team = localStorage.getItem("team");
    const alleTeams = ["aandrijving", "programma", "klankbron"];
    const andereTeams = alleTeams.filter(t => t !== team);

    const inputId = index === 0 ? "team2Input" : "team3Input";
    const feedbackId = index === 0 ? "team2Feedback" : "team3Feedback";
    const blokId = index === 0 ? "team2Blok" : "team3Blok";

    const input = document.getElementById(inputId);
    const feedback = document.getElementById(feedbackId);
    const blok = document.getElementById(blokId);

    const invoer = input.value.trim().toUpperCase();
    
    const expectedTeamString = andereTeams[index];
    const expectedTeamId = TEAM_IDS[expectedTeamString];

    try {
        const decodedData = decodeTeamCode(invoer);

        if (decodedData.team_id !== expectedTeamId) {
            feedback.textContent = "Deze code is van een ander team!";
            return;
        }

        correcteCodes[index] = true;
        localStorage.setItem(`team_${expectedTeamString}_score`, decodedData.score);
        localStorage.setItem(`team_${expectedTeamString}_time`, decodedData.time_left);

        blok.innerHTML = `
            <h2>
                Team: ${expectedTeamString}
            </h2>
            <div class="codeCorrect">
                Code correct!
            </div>
        `;

        if (correcteCodes[0] && correcteCodes[1]) {
            const eindScore = localStorage.getItem("score");

            // totalSeconds is the time LEFT, so time spent = total - left
            const resterend = parseInt(localStorage.getItem("totalSeconds"));
            const bestedeSeconden = TOTAAL_SECONDEN - (isNaN(resterend) ? TOTAAL_SECONDEN : resterend);

            let minutes = Math.floor(bestedeSeconden / 60);
            let seconds = bestedeSeconden % 60;
            if (seconds < 10) seconds = "0" + seconds;

            localStorage.setItem("eindScore", eindScore);
            localStorage.setItem("eindTijd", minutes + ":" + seconds);

            window.location.href = "video/video.html?team=" + team + "&type=outro";
        }

    } catch (error) {
        if (error.message.includes("Invalid character")) {
            feedback.textContent = "Ongeldige tekens gebruikt.";
        } else if (error.message.includes("Expired code")) {
            feedback.textContent = "Deze code is verlopen (niet van vandaag).";
        } else {
            feedback.textContent = "Onjuist of typefout (Checksum mismatch).";
        }
    }
}
// Base33: Numbers (10) + Letters (21) + Symbols (2) = 33 


function encodeBase33(num) {
    if (num === 0n) return ALPHABET[0];
    let str = "";
    while (num > 0n) {
        let remainder = Number(num % BASE);
        str = ALPHABET[remainder] + str;
        num = num / BASE;
    }
    return str;
}

function decodeBase33(str) {
    let num = 0n;
    for (let i = 0; i < str.length; i++) {
        let charIndex = BigInt(ALPHABET.indexOf(str[i]));
        if (charIndex === -1n) throw new Error("Invalid character in code");
        num = num * BASE + charIndex;
    }
    return num;
}

function generateTeamCode(teamId, score, timeLeft) {
    const today = new Date();
    const currentMonth = today.getMonth() + 1; // 1-12
    const currentDay = today.getDate();        // 1-31

    // convert values into bigint and apply bitmasks
    const bTeam = BigInt(teamId) & 7n;          // 3 bits (0-7)
    const bScore = BigInt(score) & 255n;        // 8 bits (0-255)
    const bTime = BigInt(timeLeft) & 4095n;     // 12 bits (0-4095)
    const bDay = BigInt(currentDay) & 31n;      // 5 bits (0-31)
    const bMonth = BigInt(currentMonth) & 15n;  // 4 bits (0-15)

    // [Month: 4] [Day: 5] [Time: 12] [Score: 8] [Team: 3]
    const rawData = (bMonth << 28n) | (bDay << 23n) | (bTime << 11n) | (bScore << 3n) | bTeam;

    // obfuscate a bit
    const encData = rawData ^ SECRET_KEY;

    const checksum = encData % 8192n;
    const finalNum = (checksum << 32n) | encData;

    // Convert to Base33
    return encodeBase33(finalNum).padStart(9, '0');
}

function decodeTeamCode(code) {
    if (code.length !== 9) throw new Error("Code must be exactly 9 characters");

    const finalNum = decodeBase33(code);

    const checksum = finalNum >> 32n;
    const encData = finalNum & 0xFFFFFFFFn;

    if (encData % 8192n !== checksum) {
        throw new Error("Invalid team code: Checksum mismatch.");
    }

    // de-obfuscate
    const rawData = encData ^ SECRET_KEY;

    // Unpack variables using bitmasks
    const bTeam = rawData & 7n;
    const bScore = (rawData >> 3n) & 255n;
    const bTime = (rawData >> 11n) & 4095n;
    const bDay = (rawData >> 23n) & 31n;
    const bMonth = (rawData >> 28n) & 15n;

    // check if date matches TODAY
    const today = new Date();
    const currentMonth = today.getMonth() + 1;
    const currentDay = today.getDate();

    if (Number(bMonth) !== currentMonth || Number(bDay) !== currentDay) {
        throw new Error("wrong date");
    }

    return {
        team_id: Number(bTeam),
        score: Number(bScore),
        time_left: Number(bTime)
    };
}


// =================================================
// TEMPLATE
// =================================================


// performs page-specific setup when the DOM has loaded
window.addEventListener("DOMContentLoaded", () => {
    
    // show the continue button when a saved game exists
    const continueBtn = document.getElementById("continueBtn");
    if (continueBtn && localStorage.getItem("team") && localStorage.getItem("totalSeconds") && localStorage.getItem("score") > 0) {
        continueBtn.style.display = "block";
        document.getElementById("continueText").style.display = "block";
        
        continueBtn.addEventListener("click", () => {
            window.location.href = "template.html";
        });
    }

    // automatically focus and capitalize answer input
    const antwoordInput1 = document.getElementById("antwoordInput1");
    if (antwoordInput1) {
        antwoordInput1.focus();

        antwoordInput1.addEventListener("input", (e) => {
            e.target.value = e.target.value.toUpperCase();
        });
    }

    // use team-specific styling on the game page
    const path = window.location.pathname;

    if (
        path.includes("template.html")
    ) {
        applyTeamTheme();
    }

});
