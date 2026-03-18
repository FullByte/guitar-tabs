const FALLBACK_LIBRARY = [
  {
    path: "midi/the-beatles-dig_it.gp4",
    label: "The Beatles - Dig It",
    type: "gp4",
  },
];

const wrapper = document.querySelector(".at-wrap");
const main = wrapper.querySelector(".at-main");
const overlay = wrapper.querySelector(".at-overlay");
const overlayTitle = wrapper.querySelector(".at-overlay-title");
const overlayCopy = wrapper.querySelector(".at-overlay-copy");
const trackList = wrapper.querySelector(".at-track-list");
const localFileInput = document.querySelector("#local-file-input");
const browseSongsButton = document.querySelector(".at-browse-songs");
const currentSongName = document.querySelector(".library-current-name");
const songBrowser = document.querySelector(".song-browser");
const songBrowserBackdrop = document.querySelector(".song-browser-backdrop");
const songBrowserClose = document.querySelector(".song-browser-close");
const songBrowserSearch = document.querySelector(".song-browser-search");
const songBrowserList = document.querySelector(".song-browser-list");
const songBrowserEmpty = document.querySelector(".song-browser-empty");
const playerProgress = wrapper.querySelector(".at-player-progress");
const songTitle = wrapper.querySelector(".at-song-title");
const songArtist = wrapper.querySelector(".at-song-artist");
const songPosition = wrapper.querySelector(".at-song-position");
const stopButton = wrapper.querySelector(".at-player-stop");
const playPauseButton = wrapper.querySelector(".at-player-play-pause");
const countInButton = wrapper.querySelector(".at-count-in");
const metronomeButton = wrapper.querySelector(".at-metronome");
const loopButton = wrapper.querySelector(".at-loop");
const printButton = wrapper.querySelector(".at-print");
const speedSelect = wrapper.querySelector(".at-speed-select");
const zoomSelect = wrapper.querySelector(".at-zoom-select");
const layoutSelect = wrapper.querySelector(".at-layout-select");

const state = {
  library: [],
  currentEntry: null,
  filteredLibraryIndices: [],
  highlightedLibraryIndex: -1,
  isSongBrowserOpen: false,
  previousSecond: -1,
};

const settings = {
  player: {
    enablePlayer: true,
    soundFont:
      "https://cdn.jsdelivr.net/npm/@coderline/alphatab@latest/dist/soundfont/sonivox.sf2",
    scrollElement: wrapper.querySelector(".at-viewport"),
  },
};

const api = new alphaTab.AlphaTabApi(main, settings);
api.playbackSpeed = 1;

function humanizeFileName(fileName) {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getFileName(path) {
  return path.split("/").pop() || path;
}

function normalizeEntry(entry) {
  if (typeof entry === "string") {
    return {
      path: entry,
      label: humanizeFileName(getFileName(entry)),
      type: (entry.split(".").pop() || "").toLowerCase(),
    };
  }

  const path = entry.path || entry.file || entry.url || "";
  return {
    path,
    label: entry.label || humanizeFileName(getFileName(path)),
    type: entry.type || (path.split(".").pop() || "").toLowerCase(),
  };
}

function setCurrentSongDisplay(name) {
  currentSongName.textContent = name;
}

function showOverlay(title, copy) {
  overlayTitle.textContent = title;
  overlayCopy.textContent = copy;
  overlay.hidden = false;
}

function hideOverlay() {
  overlay.hidden = true;
}

function setPlayerControlsEnabled(enabled) {
  stopButton.classList.toggle("disabled", !enabled);
  playPauseButton.classList.toggle("disabled", !enabled);
}

function updatePlayPauseButton() {
  const isPlaying = api.playerState === alphaTab.synth.PlayerState.Playing;
  playPauseButton.textContent = isPlaying ? "Pause" : "Play";
}

function syncActiveTrackState() {
  const activeTracks = new Set(api.tracks.map((track) => track.index));
  trackList.querySelectorAll(".at-track").forEach((item) => {
    item.classList.toggle("active", activeTracks.has(item.track.index));
  });
}

function createTrackItem(track) {
  const item = document
    .querySelector("#at-track-template")
    .content.cloneNode(true).firstElementChild;
  item.track = track;
  item.querySelector(".at-track-name").textContent = track.name;
  item.querySelector(".at-track-meta").textContent =
    track.shortName || "Render this track";
  item.querySelector(".at-track-icon").textContent = track.isPercussion
    ? "DR"
    : "TR";
  item.addEventListener("click", () => {
    api.renderTracks([track]);
  });
  return item;
}

function resetPlayerPosition() {
  state.previousSecond = -1;
  songPosition.textContent = "00:00 / 00:00";
}

function formatDuration(milliseconds) {
  let totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  totalSeconds -= minutes * 60;
  return (
    String(minutes).padStart(2, "0") +
    ":" +
    String(totalSeconds).padStart(2, "0")
  );
}

function selectLibraryEntry(index) {
  if (index < 0 || index >= state.library.length) {
    return;
  }

  const entry = state.library[index];
  state.currentEntry = entry;
  setCurrentSongDisplay(entry.label);
  songTitle.textContent = entry.label;
  songArtist.textContent = entry.type.toUpperCase() + " from midi/";
  resetPlayerPosition();
  playerProgress.textContent = "0%";
  setPlayerControlsEnabled(false);
  updatePlayPauseButton();
  api.stop();

  if (entry.type === "mid" || entry.type === "midi") {
    playerProgress.textContent = "Unsupported";
    showOverlay(
      "MIDI import is not supported",
      "alphaTab can play MIDI generated from supported score files, but it cannot import .mid or .midi files as notation."
    );
    return;
  }

  showOverlay("Loading score", "Fetching " + entry.label + " from midi/.");
  api.load(entry.path);
}

async function loadLocalFile(file) {
  if (!file) {
    return;
  }

  state.currentEntry = {
    label: humanizeFileName(file.name),
    type: (file.name.split(".").pop() || "file").toLowerCase(),
    path: file.name,
  };

  setCurrentSongDisplay(state.currentEntry.label);
  songTitle.textContent = state.currentEntry.label;
  songArtist.textContent = "Loaded from your device";
  resetPlayerPosition();
  playerProgress.textContent = "Local file";
  setPlayerControlsEnabled(false);
  updatePlayPauseButton();
  showOverlay(
    "Loading local file",
    "Reading " + file.name + " directly from your computer."
  );
  api.stop();
  api.load(await file.arrayBuffer());
}

async function loadLibrary() {
  try {
    const response = await fetch("library.json", {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error("Library is empty.");
    }

    return data.map(normalizeEntry).filter((entry) => entry.path);
  } catch (error) {
    console.warn("Falling back to built-in library list.", error);
    return FALLBACK_LIBRARY.map(normalizeEntry);
  }
}

function getFilteredLibraryIndices() {
  const query = songBrowserSearch.value.trim().toLowerCase();
  return state.library
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      if (!query) {
        return true;
      }

      return (
        entry.label.toLowerCase().includes(query) ||
        entry.path.toLowerCase().includes(query)
      );
    })
    .map(({ index }) => index);
}

function applySongBrowserHighlight(scrollIntoView) {
  const items = songBrowserList.querySelectorAll(".song-browser-item");
  items.forEach((item) => {
    const libraryIndex = Number(item.dataset.libraryIndex);
    const isHighlighted = libraryIndex === state.highlightedLibraryIndex;
    item.classList.toggle("is-highlighted", isHighlighted);
    item.setAttribute("aria-selected", isHighlighted ? "true" : "false");
    if (isHighlighted && scrollIntoView) {
      item.scrollIntoView({ block: "nearest" });
    }
  });
}

function ensureSongBrowserHighlight() {
  if (!state.filteredLibraryIndices.length) {
    state.highlightedLibraryIndex = -1;
    return;
  }

  if (!state.filteredLibraryIndices.includes(state.highlightedLibraryIndex)) {
    const currentIndex = state.currentEntry
      ? state.library.findIndex((entry) => entry.path === state.currentEntry.path)
      : -1;
    state.highlightedLibraryIndex = state.filteredLibraryIndices.includes(currentIndex)
      ? currentIndex
      : state.filteredLibraryIndices[0];
  }
}

function renderSongBrowserList() {
  state.filteredLibraryIndices = getFilteredLibraryIndices();
  ensureSongBrowserHighlight();
  songBrowserList.innerHTML = "";

  if (!state.filteredLibraryIndices.length) {
    songBrowserEmpty.hidden = false;
    return;
  }

  songBrowserEmpty.hidden = true;
  for (const libraryIndex of state.filteredLibraryIndices) {
    const entry = state.library[libraryIndex];
    const item = document
      .querySelector("#song-browser-item-template")
      .content.cloneNode(true).firstElementChild;
    item.dataset.libraryIndex = String(libraryIndex);
    item.querySelector(".song-browser-item-name").textContent = entry.label;
    item.querySelector(".song-browser-item-path").textContent = entry.path;
    item.querySelector(".song-browser-item-type").textContent = entry.type;
    item.classList.toggle(
      "is-current",
      !!state.currentEntry && state.currentEntry.path === entry.path
    );
    item.addEventListener("click", () => {
      closeSongBrowser(false);
      selectLibraryEntry(libraryIndex);
    });
    item.addEventListener("mousemove", () => {
      if (state.highlightedLibraryIndex !== libraryIndex) {
        state.highlightedLibraryIndex = libraryIndex;
        applySongBrowserHighlight(false);
      }
    });
    songBrowserList.appendChild(item);
  }

  applySongBrowserHighlight(false);
}

function moveSongBrowserHighlight(direction) {
  if (!state.filteredLibraryIndices.length) {
    return;
  }

  const currentPosition = state.filteredLibraryIndices.indexOf(
    state.highlightedLibraryIndex
  );
  const nextPosition =
    currentPosition === -1
      ? 0
      : (currentPosition + direction + state.filteredLibraryIndices.length) %
        state.filteredLibraryIndices.length;
  state.highlightedLibraryIndex = state.filteredLibraryIndices[nextPosition];
  applySongBrowserHighlight(true);
}

function openSongBrowser() {
  if (!state.library.length) {
    return;
  }

  state.isSongBrowserOpen = true;
  songBrowser.hidden = false;
  document.body.classList.add("modal-open");
  songBrowserSearch.value = "";
  renderSongBrowserList();
  window.setTimeout(() => {
    songBrowserSearch.focus();
    songBrowserSearch.select();
  }, 0);
}

function closeSongBrowser(restoreFocus = true) {
  state.isSongBrowserOpen = false;
  songBrowser.hidden = true;
  document.body.classList.remove("modal-open");
  if (restoreFocus) {
    browseSongsButton.focus();
  }
}

function populateLibrary(library) {
  state.library = library;

  if (!library.length) {
    browseSongsButton.classList.add("disabled");
    setCurrentSongDisplay("No score loaded");
    showOverlay(
      "No files found",
      "Add supported score files to the midi folder and refresh library.json from the project root."
    );
    return;
  }

  browseSongsButton.classList.remove("disabled");
  selectLibraryEntry(0);
}

browseSongsButton.addEventListener("click", () => {
  if (browseSongsButton.classList.contains("disabled")) {
    return;
  }
  openSongBrowser();
});

localFileInput.addEventListener("change", async () => {
  const [file] = localFileInput.files;
  await loadLocalFile(file);
});

songBrowserClose.addEventListener("click", () => {
  closeSongBrowser();
});

songBrowserBackdrop.addEventListener("click", () => {
  closeSongBrowser();
});

songBrowserSearch.addEventListener("input", () => {
  renderSongBrowserList();
});

songBrowser.addEventListener("keydown", (event) => {
  if (!state.isSongBrowserOpen) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    closeSongBrowser();
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    moveSongBrowserHighlight(1);
    return;
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    moveSongBrowserHighlight(-1);
    return;
  }

  if (event.key === "Enter" && state.highlightedLibraryIndex >= 0) {
    event.preventDefault();
    closeSongBrowser(false);
    selectLibraryEntry(state.highlightedLibraryIndex);
  }
});

stopButton.addEventListener("click", () => {
  api.stop();
  resetPlayerPosition();
  updatePlayPauseButton();
});

playPauseButton.addEventListener("click", () => {
  if (playPauseButton.classList.contains("disabled")) {
    return;
  }
  api.playPause();
});

countInButton.classList.add("active");
api.countInVolume = 1;
countInButton.addEventListener("click", () => {
  countInButton.classList.toggle("active");
  api.countInVolume = countInButton.classList.contains("active") ? 1 : 0;
});

metronomeButton.addEventListener("click", () => {
  metronomeButton.classList.toggle("active");
  api.metronomeVolume = metronomeButton.classList.contains("active") ? 1 : 0;
});

loopButton.addEventListener("click", () => {
  loopButton.classList.toggle("active");
  api.isLooping = loopButton.classList.contains("active");
});

printButton.addEventListener("click", () => {
  api.print();
});

speedSelect.addEventListener("change", () => {
  api.playbackSpeed = Number(speedSelect.value);
});

zoomSelect.addEventListener("change", () => {
  api.settings.display.scale = Number(zoomSelect.value) / 100;
  api.updateSettings();
  api.render();
});

layoutSelect.addEventListener("change", () => {
  api.settings.display.layoutMode =
    layoutSelect.value === "horizontal"
      ? alphaTab.LayoutMode.Horizontal
      : alphaTab.LayoutMode.Page;
  api.updateSettings();
  api.render();
});

api.renderStarted.on(() => {
  showOverlay("Rendering notation", "alphaTab is drawing the sheet music.");
  syncActiveTrackState();
});

api.renderFinished.on(() => {
  hideOverlay();
  syncActiveTrackState();
});

api.scoreLoaded.on((score) => {
  trackList.innerHTML = "";
  score.tracks.forEach((track) => {
    trackList.appendChild(createTrackItem(track));
  });

  songTitle.textContent =
    score.title || (state.currentEntry && state.currentEntry.label) || "Untitled";
  songArtist.textContent =
    score.artist ||
    score.album ||
    ((state.currentEntry && state.currentEntry.type.toUpperCase()) || "Score");
  resetPlayerPosition();
});

api.soundFontLoad.on((event) => {
  if (!event.total) {
    playerProgress.textContent = "Loading sound";
    return;
  }
  const percentage = Math.floor((event.loaded / event.total) * 100);
  playerProgress.textContent = percentage + "%";
});

api.playerReady.on(() => {
  setPlayerControlsEnabled(true);
  playerProgress.textContent = "Ready";
  updatePlayPauseButton();
});

api.playerStateChanged.on(() => {
  updatePlayPauseButton();
});

api.playerPositionChanged.on((event) => {
  const currentSecond = Math.floor(event.currentTime / 1000);
  if (currentSecond === state.previousSecond) {
    return;
  }

  state.previousSecond = currentSecond;
  songPosition.textContent =
    formatDuration(event.currentTime) + " / " + formatDuration(event.endTime);
});

api.playerFinished.on(() => {
  updatePlayPauseButton();
  songPosition.textContent =
    formatDuration(api.endTime) + " / " + formatDuration(api.endTime);
});

api.error.on((error) => {
  console.error(error);
  setPlayerControlsEnabled(false);
  playerProgress.textContent = "Error";

  if (String(error && error.message).includes("No compatible importer found")) {
    showOverlay(
      "File format not supported",
      "alphaTab imports Guitar Pro, MusicXML, CapXML, and alphaTex, but not .mid or .midi files."
    );
    return;
  }

  showOverlay(
    "Could not load this score",
    "The browser may be blocking local file requests. Try Open local file or serve this folder over http."
  );
});

loadLibrary().then(populateLibrary);
