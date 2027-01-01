import { FlashList } from '@shopify/flash-list';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { albumIdOf, type Credit } from '@/domain/catalog';
import type { LibraryReader } from '@/domain/ports';
import { useLibraryReading } from '@/features/library/useLibraryReading';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useWebLink } from '@/features/navigation/useWebLink';
import { ListBar } from '@/features/player/ListBar';
import { useServices } from '@/services/ServicesContext';
import { STRINGS, licenseName } from '@/strings';
import { AlertText } from '@/ui/AlertText';
import { Backdrop } from '@/ui/Backdrop';
import { EmptyState } from '@/ui/EmptyState';
import { TextLink } from '@/ui/TextLink';
import { TitleBar } from '@/ui/TitleBar';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

const PAGE_SIZE = 200;

/** Who made the tracks of the catalogue, and under which license they are shared. */
export function CreditsScreen() {
  const insets = useSafeAreaInsets();
  const { goBack, switchTo } = useScreenMoves();
  const { credits, loadMore } = useCredits();
  const { openLink, hasLinkFailed } = useWebLink();
  const [barHeight, setBarHeight] = useState(0);
  const { title, intro, emptyTitle, emptyBody } = STRINGS.credits;
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.form} />
      <FlashList
        data={credits}
        keyExtractor={({ trackId }) => String(trackId)}
        renderItem={({ item }) => <CreditRow credit={item} onOpenLink={openLink} />}
        onEndReached={loadMore}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleBar}>
              <TitleBar title={title} backLabel={STRINGS.back} onBack={goBack} />
            </View>
            {hasLinkFailed && <AlertText text={STRINGS.linkFailed} />}
            {credits.length > 0 && <Text style={styles.intro}>{intro}</Text>}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyState
              title={emptyTitle}
              body={emptyBody}
              action={{
                label: STRINGS.library.openCatalog,
                onPress: () => switchTo('/catalog'),
              }}
            />
          </View>
        }
        maintainVisibleContentPosition={{ disabled: true }}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(barHeight, insets.bottom) + 16,
        }}
      />
      <ListBar tab="settings" onHeightChange={setBarHeight} />
    </View>
  );
}

/** The first credits, then the following ones as the user scrolls. */
function useCredits() {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const credits = useLibraryReading(
    useCallback((library: LibraryReader) => library.listCredits({ offset: 0, limit }), [limit]),
  );
  return {
    credits,
    loadMore() {
      if (credits.length === limit) setLimit(limit + PAGE_SIZE);
    },
  };
}

type CreditRowProps = { credit: Credit; onOpenLink: (address: string) => Promise<void> };

function CreditRow({ credit, onOpenLink }: CreditRowProps) {
  const { catalog } = useServices();
  const { title, artist, licenseUrl } = credit;
  const license = licenseName(licenseUrl);
  const { album, albumLabel, licenseLabel } = STRINGS.credits;
  return (
    <View style={styles.credit}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.artist}>{artist ?? STRINGS.unknownArtist}</Text>
      <View style={styles.links}>
        <TextLink
          text={license}
          label={licenseLabel(license, title)}
          onPress={() => void onOpenLink(licenseUrl)}
        />
        <TextLink
          text={album}
          label={albumLabel(title)}
          onPress={() => void onOpenLink(catalog.pageUrl(albumIdOf(credit)))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  header: { gap: 14, paddingBottom: 6 },
  titleBar: { paddingHorizontal: spacing.screen },
  intro: { ...textStyles.label, color: colors.gray, paddingHorizontal: 20 },
  empty: { paddingVertical: 48 },
  credit: {
    marginHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  title: { ...textStyles.rowTitle, color: colors.white },
  artist: { ...textStyles.secondary, color: colors.gray },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, paddingTop: 4 },
});
