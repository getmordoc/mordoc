/*
 * The components every Markdoc text is rendered with: the pages, and the
 * texts of the API pages.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { CodeBlock } from './code-block/CodeBlock.js';
import { Image } from './image/Image.js';
import { AdvancedImage } from './advanced-image/AdvancedImage.js';
import { Clip } from './clip/Clip.js';
import { VideoEmbed } from './video-embed/VideoEmbed.js';
import { Diagram } from './diagram/Diagram.js';
import { Callout } from './callout/Callout.js';
import { Card } from './card/Card.js';
import { CardGrid } from './card/CardGrid.js';
import { Accordion } from './accordion/Accordion.js';
import { Accordions } from './accordion/Accordions.js';
import { Column } from './columns/Column.js';
import { Columns } from './columns/Columns.js';
import { ContentLink } from './link/ContentLink.js';
import { Heading } from './heading/Heading.js';
import { Button } from './button/Button.js';

/**
 * The components of every Markdoc text: a page, and an API page's text and
 * field descriptions, which must work like a page. One map, so a tag added
 * to it works everywhere; a landing page adds `Hero` and `Section`.
 */
export const contentComponents = {
  CodeBlock,
  Image,
  AdvancedImage,
  Clip,
  VideoEmbed,
  Callout,
  Card,
  CardGrid,
  Accordion,
  Accordions,
  Column,
  Columns,
  ContentLink,
  Heading,
  Button,
  Diagram,
};
