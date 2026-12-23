import './ga.css';
import { GA_MEASUREMENT_ID } from './config';
import { startGaFrame } from './gaFrame';

startGaFrame(GA_MEASUREMENT_ID, window);
