/**
 * Meeting Research Display
 * Clean, scannable results optimized for meeting participants
 */

class ResearchDisplay {
    constructor() {
        this.currentResults = new Map(); // meetingId -> results
    }

    /**
     * Display research results in a meeting-friendly format
     */
    displayResearchResult(data) {
        console.log('🎯 displayResearchResult called with:', data);
        const container = document.getElementById('browser-screenshots');
        console.log('🎯 Container found:', !!container);
        if (!container) {
            console.error('Container #browser-screenshots not found');
            return;
        }

        // Remove any existing progress indicators
        const progressContainer = document.getElementById('research-progress');
        if (progressContainer) {
            progressContainer.remove();
        }

        const resultDiv = document.createElement('div');
        resultDiv.className = 'research-result';
        
        const timestamp = new Date().toLocaleTimeString();
        const duration = data.duration ? `${data.duration}ms` : '';
        
        let resultHtml = `
            <div class="research-header">
                <h3>🔍 Research: ${data.query}</h3>
                <div class="research-meta">
                    <span class="timestamp">${timestamp}</span>
                    ${duration ? `<span class="duration">(${duration})</span>` : ''}
                    <span class="intent-badge ${data.intent}">${data.intent}</span>
                </div>
            </div>
        `;

        if (data.success && data.result) {
            resultHtml += this.formatResultByType(data.result);
        } else if (data.error) {
            resultHtml += `
                <div class="research-error">
                    <p>❌ Research failed: ${data.error}</p>
                </div>
            `;
        }

        resultDiv.innerHTML = resultHtml;
        console.log('🎯 About to append result to container. HTML length:', resultHtml.length);
        console.log('🎯 ResultDiv created:', !!resultDiv);
        container.appendChild(resultDiv);
        console.log('🎯 Result appended to container successfully');
        
        // Scroll to new result
        resultDiv.scrollIntoView({ behavior: 'smooth' });
        console.log('🎯 Scrolled to result');
        
        // Auto-collapse after 30 seconds to keep interface clean
        setTimeout(() => {
            if (resultDiv.parentNode) {
                resultDiv.classList.add('collapsed');
            }
        }, 30000);
    }

    /**
     * Format results based on research type
     */
    formatResultByType(result) {
        switch (result.type) {
            case 'lookup':
                return this.formatLookupResults(result);
            case 'website':
                return this.formatWebsiteResults(result);
            default:
                return this.formatGenericResults(result);
        }
    }

    /**
     * Format lookup/search results
     */
    formatLookupResults(result) {
        let html = '';
        
        // Featured info (instant answer)
        if (result.featuredInfo && result.featuredInfo.content) {
            html += `
                <div class="featured-answer">
                    <h4>⭐ Quick Answer</h4>
                    <p class="answer-content">${result.featuredInfo.content}</p>
                </div>
            `;
        }
        
        // Search results
        if (result.results && result.results.length > 0) {
            html += `
                <div class="search-results">
                    <h4>📋 Top Results</h4>
                    <div class="results-grid">
                        ${result.results.map(item => `
                            <div class="result-card">
                                <h5 class="result-title">
                                    <a href="${item.link}" target="_blank">${item.title}</a>
                                </h5>
                                <p class="result-snippet">${item.snippet}</p>
                                <div class="result-meta">
                                    <span class="domain">${item.domain}</span>
                                    <a href="${item.link}" target="_blank" class="visit-link">Visit →</a>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        return html;
    }

    /**
     * Format website visit results
     */
    formatWebsiteResults(result) {
        if (result.error) {
            return `
                <div class="website-error">
                    <p>❌ Could not access website: ${result.error}</p>
                </div>
            `;
        }

        const info = result.pageInfo;
        return `
            <div class="website-info">
                <div class="site-header">
                    <h4>🌐 ${new URL(result.url).hostname}</h4>
                    <a href="${result.url}" target="_blank" class="visit-site">Visit Site →</a>
                </div>
                
                <div class="site-details">
                    <h5>${info.title}</h5>
                    ${info.description ? `<p class="site-description">${info.description}</p>` : ''}
                    
                    ${info.headings && info.headings.length > 0 ? `
                        <div class="site-headings">
                            <strong>📑 Page Sections:</strong>
                            <ul>
                                ${info.headings.map(heading => `<li>${heading}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                    
                    ${info.mainContent ? `
                        <div class="site-content">
                            <strong>📄 Content Preview:</strong>
                            <p class="content-preview">${info.mainContent}</p>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    /**
     * Format generic results
     */
    formatGenericResults(result) {
        return `
            <div class="generic-result">
                <h4>📊 Research Result</h4>
                <pre class="result-data">${JSON.stringify(result, null, 2)}</pre>
            </div>
        `;
    }

    /**
     * Display research progress
     */
    displayResearchProgress(data) {
        // Find or create progress container
        let progressContainer = document.getElementById('research-progress');
        if (!progressContainer) {
            const container = document.getElementById('browser-screenshots');
            if (!container) {
                console.error('Container #browser-screenshots not found for progress');
                return;
            }
            
            progressContainer = document.createElement('div');
            progressContainer.id = 'research-progress';
            progressContainer.className = 'research-progress';
            progressContainer.innerHTML = `
                <div class="progress-header">
                    <h3>🔍 Research in Progress...</h3>
                    <div class="progress-spinner"></div>
                </div>
                <div class="progress-steps"></div>
            `;
            container.appendChild(progressContainer);
        }
        
        // Add progress step
        const stepsContainer = progressContainer.querySelector('.progress-steps');
        const stepDiv = document.createElement('div');
        stepDiv.className = 'progress-step';
        stepDiv.innerHTML = `
            <div class="step-time">${new Date().toLocaleTimeString()}</div>
            <div class="step-message">${data.message}</div>
        `;
        
        stepsContainer.appendChild(stepDiv);
        progressContainer.scrollIntoView({ behavior: 'smooth' });
    }

    /**
     * Display connection status
     */
    displayConnectionStatus(data) {
        const container = document.getElementById('browser-screenshots');
        if (!container) return;

        const statusDiv = document.createElement('div');
        statusDiv.className = 'connection-status';
        statusDiv.innerHTML = `
            <div class="status-header">
                <h3>🔗 Meeting Research Assistant</h3>
                <span class="status-indicator online">●</span>
            </div>
            <p class="status-message">${data.message}</p>
            <div class="voice-commands">
                <h4>🎤 Try these voice commands:</h4>
                <ul>
                    <li>"Look up Stripe pricing"</li>
                    <li>"What is GraphQL?"</li>
                    <li>"Visit github.com"</li>
                    <li>"Check the latest news about AI"</li>
                    <li>"Compare React vs Vue"</li>
                </ul>
            </div>
        `;
        
        container.appendChild(statusDiv);
        
        // Auto-hide after 10 seconds
        setTimeout(() => {
            if (statusDiv.parentNode) {
                statusDiv.style.opacity = '0.5';
            }
        }, 10000);
    }

    /**
     * Clear all results
     */
    clearResults() {
        const container = document.getElementById('browser-screenshots');
        if (container) {
            container.innerHTML = '';
        }
    }

    /**
     * Toggle result collapse/expand
     */
    toggleResult(resultElement) {
        resultElement.classList.toggle('collapsed');
    }
}

// Export for use in main application
window.ResearchDisplay = ResearchDisplay;
