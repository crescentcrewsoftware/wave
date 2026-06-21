// Player Directory Filter Functionality

document.addEventListener('DOMContentLoaded', function() {
  const filterBtns = document.querySelectorAll('.filter-btn');
  const playerCards = document.querySelectorAll('.player-directory-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', function() {
      const team = this.dataset.team;

      // Update active button
      filterBtns.forEach(b => b.classList.remove('active'));
      this.classList.add('active');

      // Filter player cards
      playerCards.forEach(card => {
        const cardTeam = card.dataset.team;
        if (team === 'all' || cardTeam === team) {
          card.style.display = 'block';
          setTimeout(() => {
            card.style.opacity = '1';
          }, 10);
        } else {
          card.style.opacity = '0';
          setTimeout(() => {
            card.style.display = 'none';
          }, 300);
        }
      });
    });
  });

  // Set initial active state
  document.querySelector('[data-team="all"]').classList.add('active');
});
