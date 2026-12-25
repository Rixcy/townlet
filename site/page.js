/** The landing page: a town you can use, how to set one up, and a prompt for one of your own. */

import { $ } from './code.js';
import { demos } from './demos.js';
import { guide } from './guide.js';
import { hero } from './hero.js';
import { live } from './live.js';
import { maker } from './maker.js';
import { theme } from './theme.js';

theme();
hero($('.hero'));
live($('.demo'));
guide(document.body);
maker(/** @type {HTMLFormElement} */ ($('#maker')));
demos();
