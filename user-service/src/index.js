const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { config } = require('./config');
const logger = require('./config/logger');

const authRoutes = require('./routes/auth.route');
const userRoutes = require('./routes/user.route');

const { corsMiddleware } = require('./middlewares/cors.middleware');
const errorHandler = require('./middlewares/error.middleware');

const app = express();

app.use(corsMiddleware);
app.use(helmet());
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/user', userRoutes);

app.get('/', (req, res) => {
  res.send('User Service is running');
});

app.use(errorHandler);

const startServer = () => {
    try{
        const server = app.listen(config.PORT, () => {
            logger.info(
                `${config.SERVICE_NAME} is running on PORT ${config.PORT}`
            );
        });
    } catch (error) {
        logger.error('Error starting server:', error);
        process.exit(1)
    }
}

startServer();