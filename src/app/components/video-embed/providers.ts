/*
 * Turns the URL of a video on YouTube, Vimeo or Loom into the URL of its
 * player.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// A small table of providers, without calls to their APIs. A new provider,
// such as Wistia, needs only an entry here.

interface VideoProvider {
  /** The name, for the button's label when the author gives no `alt` or `title`. */
  name: string;
  /** True for a host of this provider. */
  matches: (hostname: string) => boolean;
  /** The URL of the player, from any URL of the video, or null without a video id, such as a channel. */
  embedUrl: (url: URL) => string | null;
}

const providers: VideoProvider[] = [
  {
    name: 'YouTube',
    matches: (hostname) =>
      hostname === 'youtube.com' || hostname === 'youtu.be' || hostname.endsWith('.youtube.com'),
    embedUrl: (url) => {
      // youtu.be/<id> — the id is the entire pathname.
      if (url.hostname === 'youtu.be') {
        const id = url.pathname.slice(1);
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      // youtube.com/watch?v=<id>
      const v = url.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      // youtube.com/embed/<id> or youtube.com/shorts/<id> — already
      // embed-shaped, or one path segment away from it.
      const match = /^\/(?:embed|shorts)\/([^/?]+)/.exec(url.pathname);
      return match ? `https://www.youtube.com/embed/${match[1]}` : null;
    },
  },
  {
    name: 'Vimeo',
    matches: (hostname) => hostname === 'vimeo.com' || hostname === 'player.vimeo.com',
    embedUrl: (url) => {
      // player.vimeo.com/video/<id> — already embed-shaped.
      // vimeo.com/<id> — the id is the entire pathname.
      const match = /^\/(?:video\/)?(\d+)/.exec(url.pathname);
      return match ? `https://player.vimeo.com/video/${match[1]}` : null;
    },
  },
  {
    name: 'Loom',
    matches: (hostname) => hostname === 'loom.com' || hostname === 'www.loom.com',
    embedUrl: (url) => {
      // loom.com/share/<id> — the pasted, watch-page shape.
      // loom.com/embed/<id> — already embed-shaped.
      const match = /^\/(?:share|embed)\/([^/?]+)/.exec(url.pathname);
      return match ? `https://www.loom.com/embed/${match[1]}` : null;
    },
  },
];

export interface VideoEmbedInfo {
  name: string;
  embedUrl: string;
}

/**
 * The provider and player URL of a video's URL, or null for an unknown host,
 * a URL that doesn't parse, or one without a video id. `VideoEmbed` then
 * shows a card that links to the video.
 */
export function resolveVideoEmbed(src: string): VideoEmbedInfo | null {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }

  const provider = providers.find((p) => p.matches(url.hostname));
  if (!provider) return null;

  const embedUrl = provider.embedUrl(url);
  return embedUrl ? { name: provider.name, embedUrl } : null;
}
