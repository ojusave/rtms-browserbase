import express from 'express';
import axios from 'axios';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import debug from 'debug';
import helmet from 'helmet';
import logger from 'morgan';
import { dirname } from 'path';
import { fileURLToPath, URL } from 'url';


import { start } from './server/server.js';
import indexRoutes from './server/routes/index.js';
import authRoutes from './server/routes/auth.js';
import rtmsHandler from './rtms.js';
import transcriptionService from './transcriptionService.js';

import { appName, port, redirectUri } from './config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/* App Config */
const app = express();
const dbg = debug(`${appName}:app`);

const redirectHost = new URL(redirectUri).host;

// views and assets
const staticDir = `${__dirname}/public`;
const viewDir = `${__dirname}/server/views`;

app.set('view engine', 'pug');
app.set('views', viewDir);
app.locals.basedir = staticDir;

// HTTP
app.set('port', port);
app.set('trust proxy', true);
// log Axios requests and responses
const logFunc = (r) => {
    if (process.env.NODE_ENV !== 'production') {
        let { method, status, url, baseURL, config } = r;

        const endp = url || config?.url;
        const base = baseURL || config?.baseURL;
        let str = new URL(endp, base).href;

        if (method) str = `${method.toUpperCase()} ${str}`;
        if (status) str = `${status} ${str}`;

        debug(`${appName}:axios`)(str);
    }

    return r;
};

axios.interceptors.request.use(logFunc);
axios.interceptors.response.use(logFunc);

/*  Middleware */
const headers = {
    frameguard: {
        action: 'sameorigin',
    },
    hsts: {
        maxAge: 31536000,
    },
    referrerPolicy: 'same-origin',
    crossOriginEmbedderPolicy: false,
    // Add missing OWASP headers
    noSniff: true, // X-Content-Type-Options: nosniff
    contentSecurityPolicy: {
        directives: {
            'default-src': ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'", "'unsafe-inline'", 'https://appssdk.zoom.us/sdk.min.js'],
            imgSrc: ["'self'", `https://${redirectHost}`, 'data:', 'https://www.browserbase.com', 'https://*.browserbase.com'],
            'connect-src': ["'self'", `wss://${redirectHost}`, 'https://www.browserbase.com', 'https://*.browserbase.com', 'wss://connect.browserbase.com'],
            'frame-src': ["'self'", 'https://www.browserbase.com', 'https://*.browserbase.com', 'https://connect.browserbase.com'],
            'frame-ancestors': ["'self'", 'https://www.browserbase.com', 'https://*.browserbase.com'],
            'base-uri': ["'self'"],
            'form-action': ["'self'"],
            'object-src': ["'none'"],
        },
    },
};

app.use(helmet(headers));

// Add additional security headers middleware
app.use((req, res, next) => {
    // Ensure all OWASP headers are present
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    
    // Add Permissions Policy for enhanced security
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    
    next();
});

app.use(express.json());
app.use(compression());
app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));
app.use(logger('dev', { stream: { write: (msg) => dbg(msg) } }));

// Custom middleware to set MIME types before static serving
app.use((req, res, next) => {
    if (req.path.endsWith('.js') || req.path.endsWith('.mjs')) {
        res.type('application/javascript');
    } else if (req.path.endsWith('.css')) {
        res.type('text/css');
    } else if (req.path.endsWith('.json')) {
        res.type('application/json');
    }
    next();
});

// serve the dist directory for built assets (priority)
app.use(express.static(`${__dirname}/dist`));

// serve our app folder (public directory) for other assets
app.use(express.static(staticDir));

/* Routing */
app.use('/', indexRoutes);
app.use('/auth', authRoutes);
rtmsHandler.initRtmsRoutes(app);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    const status = err.status || 500;
    const title = `Error ${err.status}`;

    // set locals, only providing error in development
    res.locals.message = err.message;
    res.locals.error = req.app.get('env') === 'development' ? err : {};

    if (res.locals.error) dbg(`${title} %s`, err.stack);

    // render the error page
    res.status(status);
    res.render('error');
});

// redirect users to the home page if they get a 404 route (but not for static assets)
app.get('*', (req, res, next) => {
    // Don't redirect static assets - let them 404 naturally
    if (req.path.startsWith('/js/') || req.path.startsWith('/css/') || req.path.startsWith('/img/')) {
        // Let the default Express 404 handler take over
        next();
    } else {
        res.redirect('/');
    }
});

// Start serving and initialize WebSocket server
start(app, port)
    .then((httpServer) => {
        // Pass the HTTP server instance to the WebSocket initializer
        transcriptionService.initializeTranscriptionWebSocket(httpServer);
        console.log(`HTTP and WebSocket server running on port ${port}`);
    })
    .catch(async (e) => {
        console.error(e);
        process.exit(1);
    });

export default app;
