const grid = document.getElementById("movie-grid");
const pageTitle = document.getElementById("page-title");
const loadMoreBtn = document.getElementById("load-more");
const message = document.getElementById("message");
const nowBtn = document.getElementById("now-btn");
const upcomingBtn = document.getElementById("upcoming-btn");
let currentType = "now_playing";
let currentPage = 1;
let totalPages = 1;
async function getMovies(type, page) {
  const url = "https://api.themoviedb.org/3/movie/" + type + "?language=en-US&page=" + page + "&region=US";
  const response = await fetch(url, {
    headers: {
      Authorization: "Bearer " + TMDB_TOKEN,
      accept: "application/json"
    }
  });
  const data = await response.json();
  return data;
}
function showMovies(movies) {
  movies.forEach(function(movie) {
    const card = document.createElement("div");
    card.className = "movie-card";
    const poster = movie.poster_path ? "https://image.tmdb.org/t/p/w342" + movie.poster_path : "";
    const img = poster ? '<img src="' + poster + '" alt="' + movie.title + '">' : "";
    card.innerHTML = img + "<h3>" + movie.title + "</h3><p>" + movie.release_date + "</p><p>TMDB: " + movie.vote_average + "</p>";
    grid.appendChild(card);
  });
}
async function loadMovies(clearGrid) {
  message.textContent = "Loading...";
  loadMoreBtn.style.display = "none";
  try {
    const data = await getMovies(currentType, currentPage);
    totalPages = data.total_pages;
    if (clearGrid) {
      grid.innerHTML = "";
    }
    showMovies(data.results);
    message.textContent = "";
    if (currentPage < totalPages) {
      loadMoreBtn.style.display = "block";
    }
  } catch (error) {
    message.textContent = "Could not load movies. Check your key and try again.";
  }
}
nowBtn.addEventListener("click", function() {
  currentType = "now_playing";
  currentPage = 1;
  pageTitle.textContent = "Now Playing";
  loadMovies(true);
});
upcomingBtn.addEventListener("click", function() {
  currentType = "upcoming";
  currentPage = 1;
  pageTitle.textContent = "Upcoming";
  loadMovies(true);
});
loadMoreBtn.addEventListener("click", function() {
  currentPage = currentPage + 1;
  loadMovies(false);
});
loadMovies(true);
