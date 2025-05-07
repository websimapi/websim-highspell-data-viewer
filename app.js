// ... existing code ...

// Render world entity loot details
function renderWorldEntityLootDetails(entity, container) {
    container.classList.add('open');
    
    // Determine entity type based on description
    let entityType = 'search';
    let typeIcon = 'bi-search';
    
    if (entity.desc.toLowerCase().includes('picklock')) {
        entityType = 'picklock';
        typeIcon = 'bi-key';
    } else if (entity.desc.toLowerCase().includes('treasure map')) {
        entityType = 'treasure';
        typeIcon = 'bi-map';
    } else if (entity.desc.toLowerCase().includes('chest')) {
        typeIcon = 'bi-box';
    }
    
    // Get success rate as percentage
    const successRate = formatPercentage(entity.baseProbabilityOfSuccess);
    const maxSuccessRate = formatPercentage(entity.maxLvlProbabilityOfSuccess);
    
    // Count total possible loot items
    const baseLootCount = entity.baseLoot ? entity.baseLoot.length : 0;
    const lootCount = entity.loot ? entity.loot.length : 0;
    const totalLoot = baseLootCount + lootCount;
    
    // Generate the HTML
    let detailsHTML = `
        <div class="details-header">
            <div class="loot-title">
                <i class="bi ${typeIcon}"></i>
                <h3>${entity.desc}</h3>
                <span class="loot-id-badge ${entityType}-type">${capitalizeFirstLetter(entityType)}</span>
            </div>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
            <div class="entity-details-card">
                <h4>Properties</h4>
                <div class="properties-grid">
                    <div class="property">
                        <div class="property-label">ID</div>
                        <div class="property-value">${entity._id}</div>
                    </div>
                    <div class="property">
                        <div class="property-label">Success Rate</div>
                        <div class="property-value">${successRate} - ${maxSuccessRate}</div>
                    </div>
                    <div class="property">
                        <div class="property-label">Respawn Time</div>
                        <div class="property-value">${entity.respawnTicks} ticks</div>
                    </div>
                    <div class="property">
                        <div class="property-label">Loot Chance on Respawn</div>
                        <div class="property-value">${formatPercentage(entity.oddsOfHavingLootOnRespawn)}</div>
                    </div>
                    ${entity.stunDamage ? `
                    <div class="property">
                        <div class="property-label">Stun Damage</div>
                        <div class="property-value">${entity.stunDamage}</div>
                    </div>
                    ` : ''}
                    ${entity.stunTicks ? `
                    <div class="property">
                        <div class="property-label">Stun Duration</div>
                        <div class="property-value">${entity.stunTicks} ticks</div>
                    </div>
                    ` : ''}
                </div>
            </div>
            
            ${entity.baseLoot && entity.baseLoot.length > 0 ? `
                <div class="entity-details-card mt-3">
                    <h4>Guaranteed Loot</h4>
                    <div class="loot-items-grid">
                        ${entity.baseLoot.map(item => `
                            <div class="loot-item-card">
                                <div class="loot-item-header">
                                    <div class="loot-item-name">${item.name || getItemName(item.itemId)}</div>
                                    <div class="loot-item-badge">100%</div>
                                </div>
                                <div class="loot-item-details">
                                    <div class="loot-amount">${item.amount}× (ID: ${item.itemId})</div>
                                    ${item.isIOU ? '<div class="loot-iou-tag">IOU</div>' : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
            
            ${entity.loot && entity.loot.length > 0 ? `
                <div class="entity-details-card mt-3">
                    <h4>Possible Loot</h4>
                    <div class="loot-items-grid">
                        ${entity.loot.map(item => `
                            <div class="loot-item-card">
                                <div class="loot-item-header">
                                    <div class="loot-item-name">${item.name || getItemName(item.itemId)}</div>
                                    <div class="loot-item-badge">${formatPercentage(item.odds)}</div>
                                </div>
                                <div class="loot-item-details">
                                    <div class="loot-amount">${item.amount}× (ID: ${item.itemId})</div>
                                    ${item.isIOU ? '<div class="loot-iou-tag">IOU</div>' : ''}
                                    <div class="loot-odds-bar">
                                        <div class="loot-odds-fill" style="width: ${Math.min(100, Math.round(item.odds * 100))}%"></div>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
            
            <div class="details-actions mt-3">
                <button id="analyzeEntity" class="btn btn-primary">
                    <i class="bi bi-robot"></i> Get AI Analysis
                </button>
            </div>
        </div>
    `;
    
    container.innerHTML = detailsHTML;
    
    // Set up close button event
    document.getElementById('closeDetails').addEventListener('click', () => {
        container.classList.remove('open');
    });
    
    // Set up AI analysis event
    document.getElementById('analyzeEntity').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeEntity');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            // Access aiAssistant from the window object to ensure it's defined
            const aiAssistant = window.aiAssistant;
            const insights = await aiAssistant.suggestStrategies('worldentitylootdefs', entity);
            
            // Add insights to the details panel
            const insightsSection = document.createElement('div');
            insightsSection.className = 'ai-insights mt-3';
            insightsSection.innerHTML = `
                <h4><i class="bi bi-lightbulb"></i> AI Analysis</h4>
                <div class="insights-content">${marked.parse(insights)}</div>
            `;
            
            // Replace the button with the insights
            document.querySelector('.details-actions').replaceWith(insightsSection);
        } catch (error) {
            console.error("Error getting AI insights:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing entity`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get AI Analysis`;
            }, 2000);
        }
    });
}

// ... existing code ...