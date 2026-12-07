const grid = document.getElementById("movie-grid");
const pageTitle = document.getElementById("page-title");
const loadMoreBtn = document.getElementById("load-more");
const message = document.getElementById("message");
const nowBtn = document.getElementById("now-btn");
const upcomingBtn = document.getElementById("upcoming-btn");
const mylistBtn = document.getElementById("mylist-btn");
const searchInput = document.getElementById("search");
const genreFilter = document.getElementById("genre-filter");
const sortSelect = document.getElementById("sort-select");
const modal = document.getElementById("modal");
const closeBtn = document.getElementById("close-modal");
const trailerBox = document.getElementById("trailer");
const detailTitle = document.getElementById("detail-title");
const detailCountdown = document.getElementById("detail-countdown");
const detailMeta = document.getElementById("detail-meta");
const detailImdb = document.getElementById("detail-imdb");
const detailOverview = document.getElementById("detail-overview");
const detailCast = document.getElementById("detail-cast");
const detailMessage = document.getElementById("detail-message");
const detailWatchlistBtn = document.getElementById("detail-watchlist");
let currentType = "now_playing";
let currentView = "browse";
let currentPage = 1;
let totalPages = 1;
let allMovies = [];
let genres = [];
let searchTimer = null;
let currentDetailMovie = null;
function tmdbFetch(path) {
  return fetch("https://api.themoviedb.org/3" + path, {
    headers: {
      Authorization: "Bearer " + TMDB_TOKEN,
      accept: "application/json"
    }
  }).then(function(response) {
    return response.json();
  });
}
function getWatchlist() {
  return JSON.parse(localStorage.getItem("reeltimeWatchlist") || "[]");
}
function saveWatchlist(list) {
  localStorage.setItem("reeltimeWatchlist", JSON.stringify(list));
  mylistBtn.textContent = "My List (" + list.length + ")";
}
function isSaved(id) {
  return getWatchlist().some(function(movie) {
    return movie.id === id;
  });
}
function toggleWatchlist(movie) {
  let list = getWatchlist();
  if (isSaved(movie.id)) {
    list = list.filter(function(item) {
      return item.id !== movie.id;
    });
  } else {
    list.push(movie);
  }
  saveWatchlist(list);
  return list;
}
function getCountdown(dateString) {
  if (!dateString) {
    return "";
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const release = new Date(dateString);
  const days = Math.ceil((release - today) / 86400000);
  if (days > 1) {
    return "Opens in " + days + " days";
  }
  if (days === 1) {
    return "Opens tomorrow";
  }
  if (days === 0) {
    return "Opens today";
  }
  return "In theaters now";
}
async function getMovies(type, page) {
  return tmdbFetch("/movie/" + type + "?language=en-US&page=" + page + "&region=US");
}
async function getImdbRating(title, year) {
  const key = title + " " + year;
  const saved = JSON.parse(localStorage.getItem("imdbCache") || "{}");
  if (saved[key] && Date.now() - saved[key].time < 86400000) {
    return saved[key].rating;
  }
  const response = await fetch("https://www.omdbapi.com/?apikey=" + OMDB_KEY + "&t=" + encodeURIComponent(title) + "&y=" + year);
  const data = await response.json();
  const rating = data.imdbRating || "N/A";
  saved[key] = { rating: rating, time: Date.now() };
  localStorage.setItem("imdbCache", JSON.stringify(saved));
  return rating;
}
async function loadGenres() {
  const data = await tmdbFetch("/genre/movie/list?language=en-US");
  genres = data.genres;
  genres.forEach(function(genre) {
    const option = document.createElement("option");
    option.value = genre.id;
    option.textContent = genre.name;
    genreFilter.appendChild(option);
  });
}
function showMovies(movies) {
  grid.innerHTML = "";
  movies.forEach(function(movie) {
    const card = document.createElement("div");
    card.className = "movie-card";
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    const poster = movie.poster_path ? "https://image.tmdb.org/t/p/w342" + movie.poster_path : "";
    const img = poster ? '<img src="' + poster + '" alt="' + movie.title + '">' : "";
    const year = movie.release_date ? movie.release_date.slice(0, 4) : "";
    const countdown = currentType === "upcoming" ? "<p>" + getCountdown(movie.release_date) + "</p>" : "";
    card.innerHTML = img + "<h3>" + movie.title + "</h3><p>" + movie.release_date + "</p>" + countdown + "<p>TMDB: " + movie.vote_average + "</p><p class='imdb-text'>IMDb: loading...</p>";
    const saveBtn = document.createElement("button");
    saveBtn.className = "save-btn";
    saveBtn.textContent = isSaved(movie.id) ? "Saved" : "+ Want to See";
    saveBtn.addEventListener("click", function(event) {
      event.stopPropagation();
      toggleWatchlist(movie);
      saveBtn.textContent = isSaved(movie.id) ? "Saved" : "+ Want to See";
      if (currentView === "mylist") {
        showMyList();
      }
    });
    card.appendChild(saveBtn);
    card.addEventListener("click", function() {
      showDetail(movie);
    });
    card.addEventListener("keydown", function(event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        showDetail(movie);
      }
    });
    grid.appendChild(card);
    const imdbText = card.querySelector(".imdb-text");
    getImdbRating(movie.title, year).then(function(rating) {
      if (rating === "N/A") {
        imdbText.textContent = "IMDb: Not rated yet";
      } else {
        imdbText.textContent = "IMDb: " + rating;
      }
    });
  });
}
function applyFilters() {
  let list = allMovies.slice();
  const genreId = genreFilter.value;
  if (genreId) {
    list = list.filter(function(movie) {
      return movie.genre_ids && movie.genre_ids.includes(Number(genreId));
    });
  }
  const sort = sortSelect.value;
  if (sort === "date-new") {
    list.sort(function(a, b) {
      return new Date(b.release_date) - new Date(a.release_date);
    });
  }
  if (sort === "date-old") {
    list.sort(function(a, b) {
      return new Date(a.release_date) - new Date(b.release_date);
    });
  }
  if (sort === "rating") {
    list.sort(function(a, b) {
      return b.vote_average - a.vote_average;
    });
  }
  if (sort === "title") {
    list.sort(function(a, b) {
      return a.title.localeCompare(b.title);
    });
  }
  showMovies(list);
  if (list.length === 0) {
    if (currentView === "mylist") {
      message.textContent = "You have not saved anything yet.";
    } else {
      message.textContent = "No movies found.";
    }
  } else {
    message.textContent = "";
  }
}
async function loadMovies(clearList) {
  currentView = "browse";
  message.textContent = "Loading...";
  loadMoreBtn.style.display = "none";
  try {
    const data = await getMovies(currentType, currentPage);
    totalPages = data.total_pages;
    if (clearList) {
      allMovies = data.results;
    } else {
      allMovies = allMovies.concat(data.results);
    }
    applyFilters();
    if (currentPage < totalPages) {
      loadMoreBtn.style.display = "block";
    }
  } catch (error) {
    message.textContent = "Could not load movies. Check your key and try again.";
  }
}
function showMyList() {
  currentView = "mylist";
  pageTitle.textContent = "My List";
  allMovies = getWatchlist();
  loadMoreBtn.style.display = "none";
  applyFilters();
}
async function searchMovies(query) {
  currentView = "browse";
  message.textContent = "Loading...";
  loadMoreBtn.style.display = "none";
  try {
    const data = await tmdbFetch("/search/movie?query=" + encodeURIComponent(query) + "&language=en-US&page=1");
    allMovies = data.results;
    pageTitle.textContent = "Results for '" + query + "'";
    applyFilters();
  } catch (error) {
    message.textContent = "Could not search. Try again.";
  }
}
async function showDetail(movie) {
  currentDetailMovie = movie;
  modal.classList.remove("hidden");
  detailMessage.textContent = "Loading details...";
  detailTitle.textContent = movie.title;
  detailCountdown.textContent = getCountdown(movie.release_date);
  detailMeta.textContent = "";
  detailImdb.textContent = "";
  detailOverview.textContent = "";
  detailCast.textContent = "";
  trailerBox.textContent = "Loading trailer...";
  detailWatchlistBtn.textContent = isSaved(movie.id) ? "Saved" : "+ Want to See";
  try {
    const details = await tmdbFetch("/movie/" + movie.id + "?language=en-US");
    const credits = await tmdbFetch("/movie/" + movie.id + "/credits?language=en-US");
    const videos = await tmdbFetch("/movie/" + movie.id + "/videos?language=en-US");
    detailMessage.textContent = "";
    const trailer = videos.results.find(function(video) {
      return video.site === "YouTube" && video.type === "Trailer";
    }) || videos.results.find(function(video) {
      return video.site === "YouTube" && video.type === "Teaser";
    });
    if (trailer) {
      trailerBox.innerHTML = '<iframe src="https://www.youtube.com/embed/' + trailer.key + '" frameborder="0" allowfullscreen></iframe>';
    } else {
      trailerBox.textContent = "Trailer not released yet.";
    }
    detailTitle.textContent = details.title;
    detailCountdown.textContent = getCountdown(details.release_date);
    const genreNames = details.genres.map(function(g) {
      return g.name;
    }).join(", ");
    detailMeta.textContent = details.release_date + "  |  " + details.runtime + " min  |  " + genreNames + "  |  TMDB: " + details.vote_average;
    detailOverview.textContent = details.overview;
    const director = credits.crew.find(function(person) {
      return person.job === "Director";
    });
    const castNames = credits.cast.slice(0, 5).map(function(person) {
      return person.name;
    }).join(", ");
    detailCast.textContent = "Director: " + (director ? director.name : "Unknown") + "  |  Cast: " + castNames;
    if (details.imdb_id) {
      const response = await fetch("https://www.omdbapi.com/?apikey=" + OMDB_KEY + "&i=" + details.imdb_id);
      const data = await response.json();
      if (data.imdbRating && data.imdbRating !== "N/A") {
        detailImdb.textContent = "IMDb: " + data.imdbRating + " (" + data.imdbVotes + " votes)";
      } else {
        detailImdb.textContent = "IMDb: Not rated yet";
      }
    } else {
      detailImdb.textContent = "IMDb: Not rated yet";
    }
  } catch (error) {
    detailMessage.textContent = "Could not load details. Close and try again.";
    trailerBox.textContent = "";
  }
}
function closeModal() {
  modal.classList.add("hidden");
  trailerBox.innerHTML = "";
}
nowBtn.addEventListener("click", function() {
  currentType = "now_playing";
  currentPage = 1;
  pageTitle.textContent = "Now Playing";
  searchInput.value = "";
  loadMovies(true);
});
upcomingBtn.addEventListener("click", function() {
  currentType = "upcoming";
  currentPage = 1;
  pageTitle.textContent = "Upcoming";
  searchInput.value = "";
  loadMovies(true);
});
mylistBtn.addEventListener("click", showMyList);
loadMoreBtn.addEventListener("click", function() {
  currentPage = currentPage + 1;
  loadMovies(false);
});
genreFilter.addEventListener("change", applyFilters);
sortSelect.addEventListener("change", applyFilters);
detailWatchlistBtn.addEventListener("click", function() {
  if (currentDetailMovie) {
    toggleWatchlist(currentDetailMovie);
    detailWatchlistBtn.textContent = isSaved(currentDetailMovie.id) ? "Saved" : "+ Want to See";
  }
});
searchInput.addEventListener("input", function() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(function() {
    const query = searchInput.value.trim();
    if (query === "") {
      loadMovies(true);
    } else {
      searchMovies(query);
    }
  }, 300);
});
closeBtn.addEventListener("click", closeModal);
modal.addEventListener("click", function(event) {
  if (event.target === modal) {
    closeModal();
  }
});
document.addEventListener("keydown", function(event) {
  if (event.key === "Escape") {
    closeModal();
  }
});
saveWatchlist(getWatchlist());
loadGenres();
loadMovies(true);
