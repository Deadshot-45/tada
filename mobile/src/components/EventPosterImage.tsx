import React, { useEffect, useState } from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import type { EventItem } from '../types/api';
import { getCategoryFallbackImage, resolveEventImageUrl } from '../utils/booking';

interface EventPosterImageProps {
  event: Pick<EventItem, 'category' | 'imageUrl' | 'images'>;
  style: StyleProp<ImageStyle>;
}

export function EventPosterImage({ event, style }: EventPosterImageProps) {
  const primaryUri = resolveEventImageUrl(event);
  const fallbackUri = getCategoryFallbackImage(event.category);
  const [uri, setUri] = useState(primaryUri);

  useEffect(() => {
    console.log(primaryUri)
    setUri(primaryUri);
  }, [primaryUri]);

  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode="cover"
      onError={() => {
        if (uri !== fallbackUri) {
          setUri(fallbackUri);
        }
      }}
    />
  );
}
