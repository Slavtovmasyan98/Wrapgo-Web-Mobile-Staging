import {View, StyleSheet} from 'react-native';
import React from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../styles/theme';

// Pages Content Page
import OnboardingContent from './Onboarding/OnboardingContent';
import SignupAndSigninContent from './SignupAndSignin/SignupAndSigninContent';
import VereficationContent from './Verefiacation/VereficationContent';
import ContentPage from './Content/Content';

// Temp Page Success
import Success from '../components/screens/Success';
import { supabase } from '../components/service/supabase';
// ------------------------------------------------------------------------

export default function Content({isLogined}) {
    const [page, setPage] = React.useState(
        isLogined ? "content" : "onboarding"
    );
    const [signUpInfo, setSignUpInfo] = React.useState({});
    const [authInitialScreen, setAuthInitialScreen] = React.useState('signup');

    const handleLogout = React.useCallback(async () => {
        await supabase.auth.signOut();
        setSignUpInfo({});
        setAuthInitialScreen('signin');
        setPage('signupandsignin');
    }, []);

    const handleAccountDeleted = React.useCallback(() => {
        setSignUpInfo({});
        setAuthInitialScreen('signup');
        setPage('onboarding');
    }, []);

    React.useEffect(() => {
        if (isLogined) {
            setPage("content");
            setAuthInitialScreen('signup');
        } else if (page === 'content') {
            setAuthInitialScreen('signin');
            setPage('signupandsignin');
        }
    }, [isLogined]);

    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.screen, {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left + 16,
            paddingRight: insets.right + 16,
        }]}>
            {page === "onboarding" && <OnboardingContent setPage={setPage} />}
            {page === "signupandsignin" && (
                <SignupAndSigninContent
                    setPage={setPage}
                    signUpInfo={setSignUpInfo}
                    initialLocalPage={authInitialScreen}
                />
            )}
            {page === "success" && <Success title="Success" description="Your account has been created successfully!" />}
            {page === "verification" && <VereficationContent setPage={setPage} signUpInfo={signUpInfo} />}
            {page === "content" && (
                <ContentPage
                    isLogined={isLogined}
                    onLogout={handleLogout}
                    onAccountDeleted={handleAccountDeleted}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.background,
    },
});