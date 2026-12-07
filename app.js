const grid = document.getElementById("movie-grid");
const pageTitle = document.getElementById("page-title");
const loadMoreBtn = document.getElementById("load-more");
const message = document.getElementById("message");
const nowBtn = document.getElementById("now-btn");
const upcomingBtn = document.getElementById("upcoming-btn");
const searchInput = document.getElementById("search");
const genreFilter = document.getElementById("genre-filter");
const sortSelect = document.getElementById("sort-select");
const modal = document.getElementById("modal");
const closeBtn = document.getElementById("close-modal");
const trailerBox = document.getElementById("trailer");
const detailTitle = document.getElementById("detail-title");
const detailMeta = document.getElementById("detail-meta");
const detailImdb = document.getElementById("detail-imdb");
const detailOverview = document.getElementById("detail-overview");
const detailCast = document.getElementById("detail-cast");
let currentType = "now_playing";
let currentPage = 1;
let totalPages = 1;
let allMovies = [];
let genres = [];
let searchTimer = null;
function tmdbFetch(path) {
  return fetch("https://api.themoviedb.org/3" + path, {
    headers: {
      Authorization: "Bearer " + TMDB_TOKEN,
      accept: "application/json"
    }
  }).then(function(response) {
    if (!response.ok) {
      throw new Error("TMDB request failed with status " + response.status);
    }
    return response.json();
  });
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
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    const poster = movie.poster_path ? "https://image.tmdb.org/t/p/w342" + movie.poster_path : "";
    const img = poster ? '<img src="' + poster + '" alt="' + movie.title + '">' : "";
    const year = movie.release_date ? movie.release_date.slice(0, 4) : "";
    card.innerHTML = img + "<h3>" + movie.title + "</h3><p>" + movie.release_date + "</p><p>TMDB: " + movie.vote_average + "</p><p class='imdb-text'>IMDb: loading...</p>";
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
      return movie.genre_ids.includes(Number(genreId));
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
    message.textContent = "No movies found.";
  } else {
    message.textContent = "";
  }
}
async function loadMovies(clearList) {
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
async function searchMovies(query) {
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
  modal.classList.remove("hidden");
  detailTitle.textContent = movie.title;
  trailerBox.textContent = "Loading movie details...";
  detailMeta.textContent = "";
  detailImdb.textContent = "";
  detailOverview.textContent = "";
  detailCast.textContent = "";
  try {
    const [details, credits, videos] = await Promise.all([
      tmdbFetch("/movie/" + movie.id + "?language=en-US"),
      tmdbFetch("/movie/" + movie.id + "/credits?language=en-US"),
      tmdbFetch("/movie/" + movie.id + "/videos?language=en-US")
    ]);
    const trailer = videos.results.find(function(video) {
      return video.site === "YouTube" && video.type === "Trailer";
    }) || videos.results.find(function(video) {
      return video.site === "YouTube" && video.type === "Teaser";
    });
    if (trailer) {
      const iframe = document.createElement("iframe");
      iframe.src = "https://www.youtube.com/embed/" + encodeURIComponent(trailer.key);
      iframe.title = "Trailer for " + details.title;
      iframe.allowFullscreen = true;
      trailerBox.replaceChildren(iframe);
    } else {
      trailerBox.textContent = "Trailer not released yet.";
    }
    detailTitle.textContent = details.title;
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
    trailerBox.textContent = "Could not load movie details. Please try again.";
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
loadMoreBtn.addEventListener("click", function() {
  currentPage = currentPage + 1;
  loadMovies(false);
});
genreFilter.addEventListener("change", applyFilters);
sortSelect.addEventListener("change", applyFilters);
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
loadGenres();
loadMovies(true);
