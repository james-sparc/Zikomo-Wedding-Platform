import React from 'react'
import { Image, Platform, Text, View, type StyleProp, type ViewStyle, type ImageSourcePropType } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { palette as p } from './ui'
import { DesignArtwork } from './DesignArtwork'

export const serif = Platform.select({ web: 'Georgia', default: 'Fraunces_600SemiBold' })

export function Brand({ light = false }: { light?: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
    <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: light ? '#f6f3eb' : '#31594b' }}>
      <Text style={{ fontFamily: serif, fontStyle: 'italic', fontSize: 22, color: light ? '#31594b' : '#fff', lineHeight: 27 }}>g</Text>
    </View>
    <Text style={{ fontFamily: serif, fontWeight: '700', letterSpacing: -1.3, fontSize: 27, color: light ? '#fff' : p.ink }}>gather<Text style={{ color: '#b28b60' }}>.</Text></Text>
  </View>
}

export function PhotoShade({ strong = false }: { strong?: boolean }) {
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs><LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#16271e" stopOpacity={strong ? .58 : .35} />
        <Stop offset=".43" stopColor="#1c3024" stopOpacity={strong ? .35 : .08} />
        <Stop offset="1" stopColor="#14261d" stopOpacity=".86" />
      </LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  </View>
}

export function PhotoBackground({ source, style, children, strong = false, focus, artwork = false }: {
  source: ImageSourcePropType; style?: StyleProp<ViewStyle>; children: React.ReactNode; strong?: boolean; focus?: number; artwork?: boolean
}) {
  const [size, setSize] = React.useState({ width: 0, height: 0 })
  const positionPhoto = Platform.OS === 'web' && focus !== undefined && size.width > 0 && size.height > 0
  const imageWidth = Math.max(size.width, size.height * (1264 / 848))
  const imageHeight = imageWidth / (1264 / 848)
  return <View onLayout={(e) => { if (focus !== undefined) setSize(e.nativeEvent.layout) }}
    style={[{ position: 'relative', overflow: 'hidden', backgroundColor: '#304b3e' }, style]}>
    {artwork ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><DesignArtwork /></View> : <Image source={source} resizeMode="cover" style={positionPhoto ? {
      position: 'absolute', width: imageWidth, height: imageHeight,
      left: -(imageWidth - size.width) * (focus ?? .5), top: -(imageHeight - size.height) / 2,
    } : { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />}
    <PhotoShade strong={strong} />{children}
  </View>
}
