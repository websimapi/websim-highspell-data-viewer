// questRenderer.js - Module for rendering quest data and UI

/**
 * Initialize the quest renderer
 */
export function initQuestRenderer() {
    // Set up quest-specific event listeners
    setupQuestEventListeners();
}

/**
 * Set up event listeners for quest UI
 */
function setupQuestEventListeners() {
    // Event delegation for quest filtering
    document.addEventListener('click', (e) => {
        // Filter buttons
        if (e.target.closest('.quest-filter-option')) {
            const filterBtn = e.target.closest('.quest-filter-option');
            const filterType = filterBtn.getAttribute('data-filter');
            
            // Update active button
            document.querySelectorAll('.quest-filter-option').forEach(btn => {
                btn.classList.remove('active');
            });
            filterBtn.classList.add('active');
            
            // Apply filter
            filterQuests(filterType);
        }
        
        // Sort buttons
        if (e.target.closest('.quest-sort-option')) {
            const sortBtn = e.target.closest('.quest-sort-option');
            const sortBy = sortBtn.getAttribute('data-sort');
            
            // Update active button
            document.querySelectorAll('.quest-sort-option').forEach(btn => {
                btn.classList.remove('active');
            });
            sortBtn.classList.add('active');
            
            // Apply sort
            sortQuests(sortBy);
        }
        
        // Toggle checkpoint visibility
        if (e.target.closest('.toggle-checkpoints')) {
            const toggleBtn = e.target.closest('.toggle-checkpoints');
            const questCard = toggleBtn.closest('.quest-card');
            const checkpoints = questCard.querySelector('.quest-checkpoints');
            
            // Toggle the expanded class to show/hide checkpoints
            checkpoints.classList.toggle('expanded');
            
            // Toggle the active class on the button
            toggleBtn.classList.toggle('active');
            
            // Update the icon and text
            const icon = toggleBtn.querySelector('i');
            const toggleText = toggleBtn.querySelector('.toggle-text');
            
            if (checkpoints.classList.contains('expanded')) {
                icon.classList.remove('bi-chevron-down');
                icon.classList.add('bi-chevron-up');
                toggleText.textContent = 'Hide Steps';
            } else {
                icon.classList.add('bi-chevron-down');
                icon.classList.remove('bi-chevron-up');
                toggleText.textContent = 'Show Steps';
            }
        }
    });
}

/**
 * Render quests with improved UI
 * @param {Array} quests - Array of quest data
 * @param {HTMLElement} container - Container to render into
 */
export function renderQuests(quests, container) {
    if (!quests || !container) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Invalid quest data or container</h3>
                <p>Please ensure both the quest data and the container element are valid.</p>
            </div>
        `;
        return;
    }

    try {
        // Create header with filters and sort options
        const header = createQuestHeader(quests);
        
        // Create quest grid container
        const questGrid = document.createElement('div');
        questGrid.className = 'quest-grid';
        questGrid.id = 'questGrid';
        
        // If no quests are available, show a message
        if (quests.length === 0) {
            questGrid.innerHTML = `
                <div class="placeholder-message">
                    <i class="bi bi-journal-x"></i>
                    <h3>No quests available</h3>
                    <p>There are no quests to display in the data.</p>
                </div>
            `;
        } else {
            // Render each quest as a card
            quests.forEach(quest => {
                const questCard = createQuestCard(quest);
                questGrid.appendChild(questCard);
            });
        }
        
        // Clear container and append new content
        container.innerHTML = '';
        container.appendChild(header);
        container.appendChild(questGrid);
        
        // Add click handlers for quest cards
        addQuestCardHandlers(container, quests);
        
    } catch (error) {
        console.error('Error rendering quests:', error);
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Error rendering quests</h3>
                <p>An error occurred while trying to render the quest data: ${error.message}</p>
            </div>
        `;
    }
}

/**
 * Create the header section with filters and sort options
 */
function createQuestHeader(quests) {
    const header = document.createElement('div');
    header.className = 'quests-header';
    
    // Calculate total rewards for sorting
    const questsWithRewardValue = quests.map(quest => {
        let totalReward = 0;
        if (quest.reward && quest.reward.items) {
            totalReward = quest.reward.items.reduce((sum, item) => sum + (item.amt || 0), 0);
        }
        return { ...quest, totalRewardValue: totalReward };
    });
    
    // Find quest with most checkpoints
    const maxCheckpoints = quests.reduce((max, quest) => 
        quest.checkpoints && quest.checkpoints.length > max ? quest.checkpoints.length : max, 0);
    
    header.innerHTML = `
        <h3><i class="bi bi-journal-text me-2"></i>Available Quests <span class="quest-count">(${quests.length})</span></h3>
        <div class="quest-filters">
            <div class="filter-group">
                <span class="filter-label">Sort by:</span>
                <div class="btn-group">
                    <button class="btn btn-sm btn-outline-secondary quest-sort-option active" data-sort="id">ID</button>
                    <button class="btn btn-sm btn-outline-secondary quest-sort-option" data-sort="name">Name</button>
                    <button class="btn btn-sm btn-outline-secondary quest-sort-option" data-sort="length">Length</button>
                    <button class="btn btn-sm btn-outline-secondary quest-sort-option" data-sort="reward">Reward</button>
                </div>
            </div>
            
            <div class="filter-group">
                <span class="filter-label">Filter:</span>
                <div class="btn-group">
                    <button class="btn btn-sm btn-outline-primary quest-filter-option active" data-filter="all">All Quests</button>
                    <button class="btn btn-sm btn-outline-primary quest-filter-option" data-filter="short">Short (<5 steps)</button>
                    <button class="btn btn-sm btn-outline-primary quest-filter-option" data-filter="medium">Medium (5-10 steps)</button>
                    <button class="btn btn-sm btn-outline-primary quest-filter-option" data-filter="long">Long (>10 steps)</button>
                </div>
            </div>
        </div>
        <div class="quest-search">
            <input type="text" id="questSearch" class="form-control form-control-sm" placeholder="Search quests...">
            <small class="search-hint">Search by name or description</small>
        </div>
    `;
    
    // Add event listener for search
    setTimeout(() => {
        const searchInput = header.querySelector('#questSearch');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                searchQuests(e.target.value);
            });
        }
    }, 0);
    
    return header;
}

/**
 * Create a quest card HTML element
 */
function createQuestCard(quest) {
    const questCard = document.createElement('div');
    questCard.className = 'quest-card';
    questCard.setAttribute('data-quest-id', quest._id);
    
    // Determine quest length class
    let questLengthClass = 'quest-length-short';
    let questLengthText = 'Short';
    
    if (quest.checkpoints && quest.checkpoints.length > 10) {
        questLengthClass = 'quest-length-long';
        questLengthText = 'Long';
    } else if (quest.checkpoints && quest.checkpoints.length >= 5) {
        questLengthClass = 'quest-length-medium';
        questLengthText = 'Medium';
    }
    
    // Format quest rewards
    const rewardHTML = formatQuestRewards(quest.reward);
    
    // Calculate completion percentage based on checkpoint count
    const totalSteps = quest.checkpoints ? quest.checkpoints.length : 0;
    const completionPercentage = totalSteps > 0 ? Math.round(100 * (totalSteps / (totalSteps + 1))) : 100;
    
    // Create quest card HTML
    questCard.innerHTML = `
        <div class="quest-card-header ${questLengthClass}">
            <div class="quest-title-container">
                <h4 class="quest-title">${quest.name}</h4>
                <span class="quest-length-badge">${questLengthText}</span>
            </div>
            <span class="quest-id">Quest #${quest._id}</span>
        </div>
        <div class="quest-card-content">
            <div class="quest-description">${quest.desc}</div>
            
            <div class="quest-progress">
                <div class="progress-label">
                    <span>Quest Progression</span>
                    <span class="checkpoint-count">${totalSteps} steps</span>
                </div>
                <div class="progress">
                    <div class="progress-bar" role="progressbar" style="width: ${completionPercentage}%" 
                        aria-valuenow="${completionPercentage}" aria-valuemin="0" aria-valuemax="100"></div>
                </div>
            </div>
            
            <div class="quest-reward-preview">
                <h5><i class="bi bi-gift"></i> Rewards</h5>
                ${rewardHTML}
            </div>
            
            <div class="quest-checkpoints">
                <ol class="checkpoint-list">
                    ${quest.checkpoints ? quest.checkpoints.map((checkpoint, index) => `
                        <li class="checkpoint-item">
                            <div class="checkpoint-number">${index}</div>
                            <div class="checkpoint-hint">${checkpoint.hint}</div>
                        </li>
                    `).join('') : '<li>No checkpoints defined</li>'}
                </ol>
            </div>
            
            <div class="quest-card-actions">
                <button class="btn btn-sm btn-outline-secondary toggle-checkpoints">
                    <i class="bi bi-chevron-down"></i>
                    <span class="toggle-text">Show Steps</span>
                </button>
                <button class="btn btn-sm btn-primary view-quest-details">
                    <i class="bi bi-info-circle"></i> Details
                </button>
            </div>
        </div>
    `;
    
    return questCard;
}

/**
 * Format quest rewards into HTML
 */
function formatQuestRewards(reward) {
    if (!reward) {
        return '<p class="no-reward">No rewards defined</p>';
    }
    
    let rewardHTML = '<div class="reward-items">';
    
    // Experience rewards
    if (reward.exp && reward.exp.length > 0) {
        rewardHTML += '<div class="reward-exp">';
        reward.exp.forEach(exp => {
            const minXP = exp.minAmount || 0;
            const maxXP = exp.maxAmount || minXP;
            const xpRange = minXP === maxXP ? 
                `${minXP.toLocaleString()} XP` : 
                `${minXP.toLocaleString()}-${maxXP.toLocaleString()} XP`;
            
            rewardHTML += `
                <div class="exp-reward">
                    <i class="bi bi-star-fill"></i>
                    <span>${exp.skill}: ${xpRange}</span>
                </div>
            `;
        });
        rewardHTML += '</div>';
    }
    
    // Item rewards
    if (reward.items && reward.items.length > 0) {
        rewardHTML += '<div class="reward-item-list">';
        reward.items.forEach(item => {
            rewardHTML += `
                <div class="reward-item">
                    <i class="bi bi-box"></i>
                    <span>${getItemName(item.itemId)} ${item.amt.toLocaleString()}×</span>
                    ${item.isIOU ? '<span class="iou-tag">IOU</span>' : ''}
                </div>
            `;
        });
        rewardHTML += '</div>';
    }
    
    // Extra rewards (text)
    if (reward.extra && reward.extra.length > 0) {
        rewardHTML += '<div class="extra-rewards">';
        reward.extra.forEach(extra => {
            rewardHTML += `<div class="extra-reward"><i class="bi bi-patch-check"></i> ${extra}</div>`;
        });
        rewardHTML += '</div>';
    }
    
    rewardHTML += '</div>';
    return rewardHTML;
}

/**
 * Add click handlers to quest cards
 */
function addQuestCardHandlers(container, questsData) {
    // Use event delegation for better performance
    container.addEventListener('click', (e) => {
        const detailsButton = e.target.closest('.view-quest-details');
        
        if (detailsButton) {
            const questCard = detailsButton.closest('.quest-card');
            const questId = parseInt(questCard.getAttribute('data-quest-id'));
            const quest = questsData.find(q => q._id === questId);
            
            if (quest) {
                showQuestDetails(quest);
            }
        }
    });
}

/**
 * Filter quests based on length
 */
function filterQuests(filterType) {
    const questCards = document.querySelectorAll('.quest-card');
    
    questCards.forEach(card => {
        const checkpoints = card.querySelector('.checkpoint-list').children.length;
        
        if (filterType === 'all') {
            card.style.display = 'flex';
        } else if (filterType === 'short' && checkpoints < 5) {
            card.style.display = 'flex';
        } else if (filterType === 'medium' && checkpoints >= 5 && checkpoints <= 10) {
            card.style.display = 'flex';
        } else if (filterType === 'long' && checkpoints > 10) {
            card.style.display = 'flex';
        } else {
            card.style.display = 'none';
        }
    });
    
    // Show message if no quests match filter
    const questGrid = document.getElementById('questGrid');
    const visibleQuests = document.querySelectorAll('.quest-card[style="display: flex"]').length;
    
    const noResultsMessage = document.getElementById('noQuestResults');
    if (visibleQuests === 0) {
        if (!noResultsMessage) {
            const message = document.createElement('div');
            message.id = 'noQuestResults';
            message.className = 'no-results-message';
            message.innerHTML = `
                <i class="bi bi-journal-x"></i>
                <p>No quests match the selected filter</p>
            `;
            questGrid.appendChild(message);
        }
    } else if (noResultsMessage) {
        noResultsMessage.remove();
    }
}

/**
 * Sort quests based on criteria
 */
function sortQuests(sortBy) {
    const questGrid = document.getElementById('questGrid');
    const questCards = Array.from(questGrid.querySelectorAll('.quest-card'));
    
    // Sort the cards based on criteria
    questCards.sort((a, b) => {
        switch (sortBy) {
            case 'id':
                return parseInt(a.getAttribute('data-quest-id')) - parseInt(b.getAttribute('data-quest-id'));
            case 'name':
                const nameA = a.querySelector('.quest-title').textContent;
                const nameB = b.querySelector('.quest-title').textContent;
                return nameA.localeCompare(nameB);
            case 'length':
                const checkpointsA = a.querySelector('.checkpoint-list').children.length;
                const checkpointsB = b.querySelector('.checkpoint-list').children.length;
                return checkpointsB - checkpointsA; // Longest first
            case 'reward':
                // For now, just sort by the number of reward items
                const rewardItemsA = a.querySelectorAll('.reward-item').length;
                const rewardItemsB = b.querySelectorAll('.reward-item').length;
                return rewardItemsB - rewardItemsA;
            default:
                return 0;
        }
    });
    
    // Reattach the sorted cards
    questCards.forEach(card => {
        questGrid.appendChild(card);
    });
}

/**
 * Search quests by name or description
 */
function searchQuests(query) {
    const questCards = document.querySelectorAll('.quest-card');
    const lowercaseQuery = query.toLowerCase();
    let hasVisibleCards = false;
    
    // Show all cards if query is empty
    if (!query) {
        questCards.forEach(card => {
            card.style.display = 'flex';
        });
        
        // Remove any "no results" message
        const noResultsMessage = document.getElementById('noQuestResults');
        if (noResultsMessage) {
            noResultsMessage.remove();
        }
        
        return;
    }
    
    // Filter cards based on search query
    questCards.forEach(card => {
        const title = card.querySelector('.quest-title').textContent.toLowerCase();
        const description = card.querySelector('.quest-description').textContent.toLowerCase();
        
        if (title.includes(lowercaseQuery) || description.includes(lowercaseQuery)) {
            card.style.display = 'flex';
            hasVisibleCards = true;
        } else {
            card.style.display = 'none';
        }
    });
    
    // Show message if no quests match search
    const questGrid = document.getElementById('questGrid');
    const noResultsMessage = document.getElementById('noQuestResults');
    
    if (!hasVisibleCards) {
        if (!noResultsMessage) {
            const message = document.createElement('div');
            message.id = 'noQuestResults';
            message.className = 'no-results-message';
            message.innerHTML = `
                <i class="bi bi-search"></i>
                <p>No quests found matching "${query}"</p>
            `;
            questGrid.appendChild(message);
        }
    } else if (noResultsMessage) {
        noResultsMessage.remove();
    }
}

/**
 * Show detailed view of a quest
 */
function showQuestDetails(quest) {
    const detailsPanel = document.getElementById('dataDetails');
    if (!detailsPanel) {
        console.error('Details panel not found');
        return;
    }
    
    detailsPanel.classList.add('open');
    
    // Calculate total steps
    const totalSteps = quest.checkpoints ? quest.checkpoints.length : 0;
    
    // Determine quest difficulty based on steps
    let difficultyClass = 'difficulty-easy';
    let difficultyText = 'Easy';
    
    if (totalSteps > 10) {
        difficultyClass = 'difficulty-hard';
        difficultyText = 'Hard';
    } else if (totalSteps >= 5) {
        difficultyClass = 'difficulty-medium';
        difficultyText = 'Medium';
    }
    
    // Format rewards
    const formattedRewards = formatDetailedQuestRewards(quest.reward);
    
    // Create HTML for quest details
    let detailsHTML = `
        <div class="details-header">
            <div class="quest-title-area">
                <h3>${quest.name}</h3>
                <div class="quest-badges">
                    <span class="badge ${difficultyClass}">${difficultyText}</span>
                    <span class="badge bg-secondary">${totalSteps} Steps</span>
                </div>
            </div>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
            <div class="quest-detail-section">
                <h4 class="section-title">Quest Description</h4>
                <p class="quest-full-description">${quest.desc}</p>
                
                <div class="quest-meta">
                    <div class="meta-item">
                        <span class="meta-label">Quest ID</span>
                        <span class="meta-value">#${quest._id}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Difficulty</span>
                        <span class="meta-value ${difficultyClass}-text">${difficultyText}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Steps</span>
                        <span class="meta-value">${totalSteps}</span>
                    </div>
                </div>
            </div>
            
            <div class="quest-detail-section">
                <h4 class="section-title">Quest Rewards</h4>
                ${formattedRewards}
            </div>
            
            <div class="quest-detail-section">
                <h4 class="section-title">Quest Progression</h4>
                <div class="quest-journey">
                    ${quest.checkpoints ? quest.checkpoints.map((checkpoint, index) => `
                        <div class="journey-step">
                            <div class="step-number">${index}</div>
                            <div class="step-content">
                                <div class="step-hint">${checkpoint.hint}</div>
                            </div>
                        </div>
                    `).join('') : '<p>No checkpoints defined for this quest.</p>'}
                </div>
            </div>
            
            <div class="details-actions mt-3">
                <button id="analyzeQuest" class="btn btn-primary">
                    <i class="bi bi-robot"></i> Get AI Insights
                </button>
            </div>
        </div>
    `;
    
    detailsPanel.innerHTML = detailsHTML;
    
    // Set up close button event
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Set up AI analysis event
    document.getElementById('analyzeQuest').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeQuest');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            // Make sure we can access the aiAssistant
            if (typeof aiAssistant !== 'undefined') {
                const insights = await aiAssistant.suggestStrategies('questdefs', quest);
                
                // Add insights to the details panel
                const insightsSection = document.createElement('div');
                insightsSection.className = 'ai-insights mt-3';
                insightsSection.innerHTML = `
                    <h4><i class="bi bi-lightbulb"></i> AI Insights</h4>
                    <div class="insights-content">${marked.parse(insights)}</div>
                `;
                
                // Replace the button with the insights
                document.querySelector('.details-actions').replaceWith(insightsSection);
            } else {
                throw new Error("AI Assistant not available");
            }
        } catch (error) {
            console.error("Error getting AI insights:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing quest`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get AI Insights`;
            }, 2000);
        }
    });
}

/**
 * Format detailed quest rewards
 */
function formatDetailedQuestRewards(reward) {
    if (!reward) {
        return '<p class="no-reward">No rewards defined for this quest.</p>';
    }
    
    let rewardHTML = '<div class="detailed-rewards">';
    
    // Experience rewards
    if (reward.exp && reward.exp.length > 0) {
        rewardHTML += `
            <div class="reward-section">
                <h5><i class="bi bi-stars"></i> Experience</h5>
                <div class="reward-exp-grid">
        `;
        
        reward.exp.forEach(exp => {
            const minXP = exp.minAmount || 0;
            const maxXP = exp.maxAmount || minXP;
            const xpRange = minXP === maxXP ? 
                `${minXP.toLocaleString()} XP` : 
                `${minXP.toLocaleString()}-${maxXP.toLocaleString()} XP`;
            
            rewardHTML += `
                <div class="exp-reward-item">
                    <div class="exp-skill">${exp.skill}</div>
                    <div class="exp-amount">${xpRange}</div>
                </div>
            `;
        });
        
        rewardHTML += `
                </div>
            </div>
        `;
    }
    
    // Item rewards
    if (reward.items && reward.items.length > 0) {
        rewardHTML += `
            <div class="reward-section">
                <h5><i class="bi bi-box-seam"></i> Items</h5>
                <div class="reward-items-grid">
        `;
        
        reward.items.forEach(item => {
            rewardHTML += `
                <div class="reward-item-detailed">
                    <div class="item-icon">
                        <i class="bi bi-box"></i>
                    </div>
                    <div class="item-details">
                        <div class="item-name">${getItemName(item.itemId)} (ID: ${item.itemId})</div>
                        <div class="item-amount">${item.amt.toLocaleString()}×</div>
                    </div>
                    ${item.isIOU ? '<span class="iou-tag">IOU</span>' : ''}
                </div>
            `;
        });
        
        rewardHTML += `
                </div>
            </div>
        `;
    }
    
    // Extra rewards (text)
    if (reward.extra && reward.extra.length > 0) {
        rewardHTML += `
            <div class="reward-section">
                <h5><i class="bi bi-trophy"></i> Additional Rewards</h5>
                <ul class="extra-rewards-list">
        `;
        
        reward.extra.forEach(extra => {
            rewardHTML += `<li><i class="bi bi-check-circle"></i> ${extra}</li>`;
        });
        
        rewardHTML += `
                </ul>
            </div>
        `;
    }
    
    rewardHTML += '</div>';
    return rewardHTML;
}

/**
 * Helper function to get item names based on IDs
 */
function getItemName(itemId) {
    // Common item IDs from quest rewards
    const knownItems = {
        6: "Coins",
        320: "Martial Arts Headband",
        413: "Sato's Medallion"
        // Add more as needed
    };
    
    // Return known item name or "Item"
    return knownItems[itemId] || "Item";
}