import zoomSdk from '@zoom/appssdk';

// Import IframeHandler class
class IframeHandler {
    constructor() {
        this.loadTimeouts = new Map();
    }

    createSessionEmbed(sessionInfo, options = {}) {
        const {
            height = '400px',
            title = 'Live Browser Session',
            isReplay = false
        } = options;

        const container = document.createElement('div');
        container.className = 'browserbase-session-container';
        container.style.cssText = `
            margin: 10px 0;
            border: 2px solid ${isReplay ? '#28a745' : '#007acc'};
            border-radius: 8px;
            overflow: hidden;
            background: #f8f9fa;
        `;

        // Create header
        const header = this.createHeader(title, container, isReplay);
        container.appendChild(header);

        // Create main content area
        const contentArea = document.createElement('div');
        contentArea.className = 'session-content';
        
        // Try to create iframe first
        const iframe = this.createIframe(sessionInfo.sessionUrl, height);
        contentArea.appendChild(iframe);

        // Create fallback content (hidden initially)
        const fallback = this.createFallback(sessionInfo);
        fallback.style.display = 'none';
        contentArea.appendChild(fallback);

        container.appendChild(contentArea);

        // Handle iframe loading with timeout
        this.handleIframeLoading(iframe, fallback, sessionInfo.sessionUrl);

        return container;
    }

    createHeader(title, container, isReplay) {
        const header = document.createElement('div');
        header.style.cssText = `
            background: ${isReplay ? '#28a745' : '#007acc'};
            color: white;
            padding: 8px 12px;
            font-size: 12px;
            font-weight: bold;
            display: flex;
            justify-content: space-between;
            align-items: center;
        `;

        const titleSpan = document.createElement('span');
        titleSpan.textContent = title;

        const closeButton = document.createElement('button');
        closeButton.textContent = '×';
        closeButton.style.cssText = `
            background: rgba(255,255,255,0.2);
            border: none;
            color: white;
            padding: 2px 6px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 14px;
        `;
        closeButton.addEventListener('click', () => {
            container.style.display = 'none';
        });

        header.appendChild(titleSpan);
        header.appendChild(closeButton);

        return header;
    }

    createIframe(url, height) {
        const iframe = document.createElement('iframe');
        iframe.src = url;
        iframe.style.cssText = `
            width: 100%;
            height: ${height};
            border: none;
            display: block;
        `;
        iframe.allow = "fullscreen";
        iframe.sandbox = "allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox";
        
        return iframe;
    }

    createFallback(sessionInfo) {
        const fallback = document.createElement('div');
        fallback.className = 'session-fallback';
        fallback.style.cssText = `
            padding: 30px 20px;
            text-align: center;
            background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
            border-top: 1px solid #dee2e6;
        `;

        // Icon
        const icon = document.createElement('div');
        icon.innerHTML = '🌐';
        icon.style.cssText = `
            font-size: 48px;
            margin-bottom: 15px;
        `;

        // Message
        const message = document.createElement('h3');
        message.textContent = 'Live Session Available';
        message.style.cssText = `
            margin: 0 0 10px 0;
            color: #495057;
            font-size: 18px;
        `;

        const subMessage = document.createElement('p');
        subMessage.textContent = 'Due to security restrictions, the session cannot be embedded directly.';
        subMessage.style.cssText = `
            margin: 0 0 20px 0;
            color: #6c757d;
            font-size: 14px;
        `;

        // Buttons container
        const buttonsContainer = document.createElement('div');
        buttonsContainer.style.cssText = `
            display: flex;
            gap: 10px;
            justify-content: center;
            flex-wrap: wrap;
        `;

        // Main session button
        if (sessionInfo.sessionUrl) {
            const sessionButton = document.createElement('a');
            sessionButton.href = sessionInfo.sessionUrl;
            sessionButton.target = '_blank';
            sessionButton.textContent = '🚀 Open Live Session';
            sessionButton.style.cssText = `
                display: inline-block;
                padding: 12px 20px;
                background: linear-gradient(135deg, #007acc 0%, #0056b3 100%);
                color: white;
                text-decoration: none;
                border-radius: 6px;
                font-weight: bold;
                font-size: 14px;
                transition: transform 0.2s ease;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            `;
            sessionButton.addEventListener('mouseenter', () => {
                sessionButton.style.transform = 'translateY(-2px)';
            });
            sessionButton.addEventListener('mouseleave', () => {
                sessionButton.style.transform = 'translateY(0)';
            });
            buttonsContainer.appendChild(sessionButton);
        }

        // Debug button
        if (sessionInfo.debugUrl) {
            const debugButton = document.createElement('a');
            debugButton.href = sessionInfo.debugUrl;
            debugButton.target = '_blank';
            debugButton.textContent = '🔧 Debug View';
            debugButton.style.cssText = `
                display: inline-block;
                padding: 12px 20px;
                background: linear-gradient(135deg, #6c757d 0%, #495057 100%);
                color: white;
                text-decoration: none;
                border-radius: 6px;
                font-weight: bold;
                font-size: 14px;
                transition: transform 0.2s ease;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            `;
            debugButton.addEventListener('mouseenter', () => {
                debugButton.style.transform = 'translateY(-2px)';
            });
            debugButton.addEventListener('mouseleave', () => {
                debugButton.style.transform = 'translateY(0)';
            });
            buttonsContainer.appendChild(debugButton);
        }

        fallback.appendChild(icon);
        fallback.appendChild(message);
        fallback.appendChild(subMessage);
        fallback.appendChild(buttonsContainer);

        return fallback;
    }

    handleIframeLoading(iframe, fallback, url) {
        let loaded = false;
        const timeoutId = setTimeout(() => {
            if (!loaded) {
                console.log('Iframe load timeout, showing enhanced fallback');
                this.showFallback(iframe, fallback);
            }
        }, 3000); // Reduced timeout for better UX

        iframe.onload = () => {
            loaded = true;
            clearTimeout(timeoutId);
            console.log('Iframe loaded successfully');
            
            // Check if iframe actually loaded content or just a blank/error page
            setTimeout(() => {
                try {
                    // Try to access iframe content to detect if it's blocked
                    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                    if (!iframeDoc || iframeDoc.location.href === 'about:blank') {
                        this.showFallback(iframe, fallback);
                    }
                } catch (e) {
                    // Cross-origin restrictions mean it probably loaded successfully
                    console.log('Iframe content access blocked (expected for cross-origin)');
                }
            }, 1000);
        };

        iframe.onerror = () => {
            loaded = true;
            clearTimeout(timeoutId);
            console.log('Iframe failed to load, showing enhanced fallback');
            this.showFallback(iframe, fallback);
        };

        // Store timeout for cleanup
        this.loadTimeouts.set(iframe, timeoutId);
    }

    showFallback(iframe, fallback) {
        iframe.style.display = 'none';
        fallback.style.display = 'block';
        
        // Add a subtle animation
        fallback.style.opacity = '0';
        fallback.style.transform = 'translateY(10px)';
        
        requestAnimationFrame(() => {
            fallback.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            fallback.style.opacity = '1';
            fallback.style.transform = 'translateY(0)';
        });
    }

    cleanup() {
        // Clean up any pending timeouts
        for (const timeoutId of this.loadTimeouts.values()) {
            clearTimeout(timeoutId);
        }
        this.loadTimeouts.clear();
    }
}

// Global variable to track current demo progress container
let currentDemoProgressContainer = null;

// Initialize iframe handler
const iframeHandler = new IframeHandler();

// Initialize research display (will be set after DOM loads)
let researchDisplay;

// Test function for manual display testing
window.testResearchDisplay = function() {
    console.log('🧪 Testing ResearchDisplay...');
    console.log('ResearchDisplay exists:', !!researchDisplay);
    console.log('Container exists:', !!document.getElementById('browser-screenshots'));
    
    if (researchDisplay) {
        const testData = {
            intent: 'pricing',
            query: 'Test Query',
            result: {
                type: 'lookup',
                query: 'test search',
                results: [
                    { title: 'Test Result 1', link: 'https://example.com', snippet: 'Test snippet 1', domain: 'example.com' },
                    { title: 'Test Result 2', link: 'https://test.com', snippet: 'Test snippet 2', domain: 'test.com' }
                ],
                summary: 'Found 2 test results'
            },
            duration: 1000,
            timestamp: new Date().toISOString()
        };
        
        console.log('🧪 Calling displayResearchResult with test data...');
        researchDisplay.displayResearchResult(testData);
    } else {
        alert('ResearchDisplay not initialized!');
    }
};

// Simple fallback function for when IframeHandler is not available
function createSimpleFallback(sessionInfo, title) {
    const fallbackDiv = document.createElement('div');
    fallbackDiv.style.cssText = `
        margin: 10px 0;
        padding: 20px;
        border: 2px solid #007acc;
        border-radius: 8px;
        background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
        text-align: center;
    `;
    
    const titleElement = document.createElement('h3');
    titleElement.textContent = title;
    titleElement.style.cssText = `
        margin: 0 0 15px 0;
        color: #007acc;
        font-size: 16px;
    `;
    
    const message = document.createElement('p');
    message.textContent = 'Live session available - click to open in new tab';
    message.style.cssText = `
        margin: 0 0 15px 0;
        color: #6c757d;
    `;
    
    const button = document.createElement('a');
    button.href = sessionInfo.sessionUrl;
    button.target = '_blank';
    button.textContent = '🚀 Open Live Session';
    button.style.cssText = `
        display: inline-block;
        padding: 12px 20px;
        background: #007acc;
        color: white;
        text-decoration: none;
        border-radius: 6px;
        font-weight: bold;
    `;
    
    fallbackDiv.appendChild(titleElement);
    fallbackDiv.appendChild(message);
    fallbackDiv.appendChild(button);
    
    return fallbackDiv;
}

// Components already initialized above

// Main application initialization
(async () => {
    try {
        // Initialize research display after DOM is loaded
        if (typeof ResearchDisplay !== 'undefined') {
            researchDisplay = new ResearchDisplay();
            console.log('✅ ResearchDisplay initialized');
        } else {
            console.error('❌ ResearchDisplay class not found');
        }

        // Configure Zoom SDK
        const configResponse = await zoomSdk.config({
            version: '0.16.20',
            popoutSize: { width: 480, height: 360 },
            capabilities: [
                'shareApp',
                'listCameras',
                'setCamera',
                'setMicrophone',
                'listMicrophones',
                'getMeetingContext',
                'getMeetingParticipants',
                'showNotification',
                'openUrl',
                'getRunningContext',
                'getMeetingJoinUrl',
                'getMeetingUUID',
                'expandApp',
                'connect',
                'postMessage',
                'allowParticipantToRecord',
                'cloudRecording',
                'shareComputerAudio',
                'showMeetingInvitationDialog',
                'launchAppInMeeting',
                'sendAppInvitation'
            ]
        });

        console.log('Zoom SDK configured:', configResponse);

        // Connect to WebSocket for research updates
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/transcript-ws`;
        console.log('Connecting to WebSocket:', wsUrl);

        const ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            console.log('WebSocket connected successfully');
        };

        ws.onmessage = (event) => {
            console.log('Message received:', event.data);
            
            // Skip non-JSON messages
            if (!event.data.startsWith('{') && !event.data.startsWith('[')) {
                console.log('Skipping non-JSON message:', event.data);
                return;
            }
            
            try {
                const data = JSON.parse(event.data);
                console.log('Parsed message data:', data);
                
                // Handle research messages
                if (data.type === 'research_started') {
                    console.log('Research started:', data.message);
                    if (researchDisplay) {
                        researchDisplay.displayResearchProgress(data);
                    } else {
                        console.error('ResearchDisplay not initialized');
                    }
                } else if (data.type === 'research_progress') {
                    console.log('Research progress:', data.message);
                    if (researchDisplay) {
                        researchDisplay.displayResearchProgress(data);
                    } else {
                        console.error('ResearchDisplay not initialized');
                    }
                } else if (data.type === 'researchResult') {
                    console.log('Research result:', {
                        intent: data.intent,
                        query: data.query,
                        duration: data.duration,
                        source: data.source
                    });
                    console.log('Full research data:', data);
                    console.log('ResearchDisplay exists:', !!researchDisplay);
                    console.log('Container exists:', !!document.getElementById('browser-screenshots'));
                    
                    if (researchDisplay) {
                        console.log('Calling displayResearchResult...');
                        researchDisplay.displayResearchResult(data);
                        console.log('displayResearchResult called');
                    } else {
                        console.error('ResearchDisplay not initialized');
                    }
                } else {
                    console.log('Unknown message type:', data.type);
                }
            } catch (e) {
                console.error('Error parsing message:', e);
                console.error('Raw message data:', event.data);
            }
        };

        ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };

        ws.onclose = () => {
            console.log('WebSocket closed.');
        };

        // Start RTMS if in meeting (optional - don't fail if this doesn't work)
        try {
            const { runningContext } = configResponse;
            if (runningContext === 'inMeeting') {
                const rtmsResponse = await zoomSdk.callZoomApi('startRTMS');
                console.debug('RTMS Start Response:', rtmsResponse);
            }
        } catch (rtmsError) {
            console.warn('RTMS start failed (this is OK for testing):', rtmsError);
        }

    } catch (e) {
        console.error('Error in Zoom SDK:', e);
        // Continue anyway - WebSocket should still work for testing
        console.log('Continuing with WebSocket connection despite Zoom SDK error...');
    }
})();
