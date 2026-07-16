const searchForm = document.getElementById('search_form');
const wordInput = document.getElementById('word_input');
const searchBtn = document.getElementById('search_btn');
const loadingMessage = document.getElementById('loading_message');
const errorMessage = document.getElementById('error_message');
const resultSection = document.getElementById('results_section');
const resultWord = document.getElementById('result_word');
const resultPhonetic = document.getElementById('result_phonetic');
const audioBtn = document.getElementById('audio_btn');
const favoriteBtn = document.getElementById('favorite_btn');
const meaningsContainer = document.getElementById('meanings_container');
const sourceLink = document.getElementById('source_link');
const favoritesContainer = document.getElementById('favorites_container');
const emptyFavorites = document.getElementById('empty_favorites');
const themeToggle = document.getElementById('theme_toggle');

let currentAudio = null;
let currentWordData = null;

// helper functions 

function showElement(element) 
{
    element.classList.remove('hidden');
}
function hideElement(element)
{
    element.classList.add('hidden');
}
function setloading(isLoading)
{   
   if (isLoading)
    {showElement(loadingMessage); 
    searchBtn.disabled = true;
    searchBtn.textContent = 'Searching...'; }
      else 
       {hideElement(loadingMessage);
        searchBtn.disabled = false;
        searchBtn.textContent = 'Search'; }
}  
function displayError(message)
{
    errorMessage.textContent = message;
    showElement(errorMessage);
    hideElement(resultSection);
}
function clearError()
{
    hideElement(errorMessage);
}
function clearResults()
{
    resultWord.textContent = '';
    resultPhonetic.textContent = '';
    meaningsContainer.innerHTML = '';
    sourceLink.href = '';
    sourceLink.textContent = '';
    currentAudio = null;
    hideElement(audioBtn);
}

// fav system (We rebuild the favorites list every time) 
const favorites_key = 'wordly_favorites';

function getFavorites() 
{
    const data = localStorage.getItem(favorites_key);

    if (!data) {
        return [];
    }

    try {
        return JSON.parse(data);
    } catch (error) {
        console.error(error);
        return [];
    }
}
function saveFavorites(favorites)
{
    try {
        localStorage.setItem(favorites_key, JSON.stringify(favorites));
    } catch (error) {
        console.error("Error saving favorites:", error);
    }
}
function isFavorite(word)
{
    const favorites = getFavorites();

    return favorites.some(fav => fav.word.toLowerCase() === word.toLowerCase());
}
function addFavorite(wordData)
{
    const favorites = getFavorites();

     if(isFavorite(wordData.word)) 
        {
        return false; // Already a favorite
         }
    const favorite = { word: wordData.word, phonetic: wordData.phonetic, meanings: wordData.meanings, sourceUrl: wordData.sourceUrl || '' };
    favorites.push(favorite);
    saveFavorites(favorites);
    displayFavorites();
    updateFavoriteButton();
    return true;
}
function removeFavorite(word)
{
    let favorites = getFavorites();

    favorites = favorites.filter(fav => fav.word.toLowerCase() !== word.toLowerCase());

    saveFavorites(favorites);
    displayFavorites();
    updateFavoriteButton();
}
function updateFavoriteButton()
{
     if (!currentWordData) 
        return;

    const isSaved = isFavorite(currentWordData.word);

    favoriteBtn.textContent = isSaved ? "❤️" : "🔖";
    favoriteBtn.classList.toggle("saved", isSaved);
    favoriteBtn.setAttribute(
        "aria-label",
        isSaved ? "Remove from favorites" : "Save to favorites");
}
function displayFavorites()
{
    const favorites = getFavorites();

    favoritesContainer.innerHTML = '';

    if (favorites.length === 0)
        {
        favoritesContainer.appendChild(emptyFavorites);
        showElement(emptyFavorites);
        return;
        }

    hideElement(emptyFavorites);

    favorites.forEach(fav => {
        const item = document.createElement('div');
        item.className = 'favorite-item';
        item.innerHTML = `
            <div class="favorite-info">
                <div class="favorite-word">${escapeHtml(fav.word)}</div>
                ${fav.phonetic ? `<div class="favorite-phonetic">${escapeHtml(fav.phonetic)}</div>` : ''}
            </div>
            <button class="remove-btn" aria-label="Remove ${escapeHtml(fav.word)} from favorites">🗑️❌</button>
        `;

        // searching again 
        item.querySelector('.favorite-word').addEventListener('click', () => {
            wordInput.value = fav.word;
            handleSearch(new Event('submit'));
        });

        // click trash to rm
        item.querySelector('.remove-btn').addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent triggering the search
            removeFavorite(fav.word);
        });
        favoritesContainer.appendChild(item);
    });
}
// helper to prevent XSS
function escapeHtml(text) 
{
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// API 

const api_base = 'https://api.dictionaryapi.dev/api/v2/entries/en/';

async function fetchWord(word) 
{
    clearError();
    clearResults();
    setloading(true);

    try 
    {
        const response = await fetch(`${api_base}${encodeURIComponent(word)}`);

        if (!response.ok)
        {
            throw new Error(response.status === 404? "Word not found": "Network error");
        }

        const data = await response.json();

        if (!Array.isArray(data) || data.length === 0)
        {
            throw new Error("No data found for the word");
        }

        displayWordData(data[0]);
    }
    catch (error)
    {
        if (error.message === 'Word not found') {
            displayError('We could not find that word. Check the spelling and try again.');
        } else {
            displayError('Something went wrong while loading the definition. Please try again.');
        }
    }
    finally
    {
        setloading(false);
    }
}

// Display the word
function displayWordData(data)
{
    currentWordData = data;
    resultWord.textContent = data.word; // title
    // phonetic text
    const phoneticText = data.phonetic || getPhoneticText(data.phonetics);
    resultPhonetic.textContent = phoneticText || '';
    // audio
    const audioUrl = getAudioUrl(data.phonetics);
    if (audioUrl) 
    {
        currentAudio = new Audio(audioUrl);
        showElement(audioBtn);
    } 
    else 
    {
        hideElement(audioBtn);
    }
    // meanings
    if (data.meanings && data.meanings.length > 0)
        {
        data.meanings.forEach(meaning => {
            const meaningEl = createMeaningElement(meaning);
            meaningsContainer.appendChild(meaningEl);
        });
        }
    // source link
    if (data.sourceUrls && data.sourceUrls.length > 0)
        {
        sourceLink.href = data.sourceUrls[0];
        sourceLink.textContent = data.sourceUrls[0];
        }
    updateFavoriteButton();
    showElement(favoriteBtn);
    showElement(resultSection);
}
function getPhoneticText(phonetics) {
    if (!phonetics || !Array.isArray(phonetics)) return '';
    const found = phonetics.find(p => p.text);
    return found ? found.text : '';
}

function getAudioUrl(phonetics) {
    if (!phonetics || !Array.isArray(phonetics)) return null;
    const found = phonetics.find(p => p.audio && p.audio.trim() !== '');
    return found ? found.audio : null;
}

function createMeaningElement(meaning) {
    const section = document.createElement('div');
    section.className = 'meaning';
    
    const pos = document.createElement('h3');
    pos.className = 'part-of-speech';
    pos.textContent = meaning.partOfSpeech;
    section.appendChild(pos);
    
    if (meaning.definitions && meaning.definitions.length > 0) {
        const list = document.createElement('ul');
        list.className = 'definition-list';
        
        meaning.definitions.forEach(def => {
            const item = document.createElement('li');
            item.className = 'definition-item';
            
            const text = document.createElement('div');
            text.className = 'definition-text';
            text.textContent = def.definition;
            item.appendChild(text);
            
            if (def.example) {
                const example = document.createElement('div');
                example.className = 'example';
                example.textContent = `"${def.example}"`;
                item.appendChild(example);
            }
            
            list.appendChild(item);
        });
        
        section.appendChild(list);
    }
    
    const allSynonyms = getSynonyms(meaning);
    if (allSynonyms.length > 0) {
        const synContainer = document.createElement('div');
        synContainer.className = 'synonyms';
        
        const label = document.createElement('span');
        label.className = 'synonyms-label';
        label.textContent = 'Synonyms: ';
        synContainer.appendChild(label);
        
        allSynonyms.forEach(syn => {
            const tag = document.createElement('span');
            tag.className = 'synonym-tag';
            tag.textContent = syn;
            synContainer.appendChild(tag);
        });
        
        section.appendChild(synContainer);
    }
    
    return section;
}

function getSynonyms(meaning) {
    const synonyms = new Set();
    
    if (meaning.synonyms && Array.isArray(meaning.synonyms)) {
        meaning.synonyms.forEach(s => synonyms.add(s));
    }
    
    if (meaning.definitions && Array.isArray(meaning.definitions)) {
        meaning.definitions.forEach(def => {
            if (def.synonyms && Array.isArray(def.synonyms)) {
                def.synonyms.forEach(s => synonyms.add(s));
            }
        });
    }
    
    return Array.from(synonyms);
}

// Event listeners

function handleSearch(event) 
{
    event.preventDefault();

    const word = wordInput.value.trim();

    if (!word) 
    {
        displayError("Please enter a word.");
        return;
    }

    fetchWord(word);
}

searchForm.addEventListener("submit", handleSearch);

// Audio button
audioBtn.addEventListener("click", async () => {
    if (!currentAudio) return;

    try {
        await currentAudio.play();
    } 
    catch (error) {
        console.error("Audio playback failed:", error);
        displayError("Could not play pronunciation. Please try again.");
    }
});

// Favorite button
favoriteBtn.addEventListener("click", () => {
    if (!currentWordData) 
        return;
    
    if (isFavorite(currentWordData.word)) 
    {
        removeFavorite(currentWordData.word);
    } else {
        addFavorite(currentWordData);
    }
});

// theme

function updateThemeButton(isDark) {
    themeToggle.textContent = isDark ? "☀️" : "🌙";
    themeToggle.setAttribute(
        "aria-label",
        isDark ? "Toggle light mode" : "Toggle dark mode"
    );
}

themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-theme");

    const isDark = document.body.classList.contains("dark-theme");

    updateThemeButton(isDark);

    try {
        localStorage.setItem(
            "wordly_theme",
            isDark ? "dark" : "light"
        );
    } catch (error) {
        console.warn("Could not save theme preference.", error);
    }
});

// initialization

document.addEventListener("DOMContentLoaded", () => {
    displayFavorites();

    try {
        const savedTheme = localStorage.getItem("wordly_theme");

        if (savedTheme === "dark") {
            document.body.classList.add("dark-theme");
        }

        updateThemeButton(savedTheme === "dark");

    } catch (error) {
        console.warn("Could not load theme preference.", error);
    }
});