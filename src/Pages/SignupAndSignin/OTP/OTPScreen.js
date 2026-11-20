import {View, Text, StyleSheet} from 'react-native';
import React from 'react';
import {colors, spacing, typography} from '../../../styles/theme';
import {Feather} from '@expo/vector-icons';
import {sendOTP, verifyOTP, changePassword} from '../../../components/service/service';
import { supabase } from '../../../components/service/supabase';
import { setRecovering } from '../../../components/service/authFlow';
// COMPONENTS
import {TopControl} from '../../../components/ui/topControl';
import {OTPinput} from '../../../components/ui/OTPinput';
import {Button_} from '../../../components/ui/buttons';
import {Input_} from "../../../components/ui/inputs";
import {FormScroll} from '../../../components/ui/layout';
// ------------------------------------------------------------------------

export default function OTPScreen({setLocalPage, setPage}) {
    const [otp, setOtp] = React.useState({
        input1: '',
        input2: '',
        input3: '',
        input4: '',
        input5: '',
        input6: '',
    });
    const [codeError, setCodeError] = React.useState({
        error: false,
        message: '',
    });
    const [passwordError, setPasswordError] = React.useState({
        error: false,
        message: '',
    });
    const [buttonState, setButtonState] = React.useState('getOTP'); // getOTP | verify | reset

    const [emailError, setEmailError] = React.useState({
        error: false,
        message: '',
    });
    const [email, setEmail] = React.useState('');
    const [resendCooldown, setResendCooldown] = React.useState(0);
    const [password, setPassword] = React.useState({
        password: '',
        confirmPassword: '',
    });

    React.useEffect(() => {
        if (resendCooldown > 0) {
            const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [resendCooldown]);

    const handleResendOTP = async () => {
        if (resendCooldown > 0 || !email.trim()) return;
        try {
            await sendOTP(email);
            setEmailError({error: false, message: ''});
            setResendCooldown(60);
        } catch (error) {
            setEmailError({error: true, message: error.message});
        }
    };

    const handleSubmit = () => {
        if (buttonState === 'reset') {
            if (password.password !== password.confirmPassword) {
                setPasswordError({error: true, message: 'Passwords do not match'});
                return;
            } else if (password.password.length < 8) {
                setPasswordError({error: true, message: 'Password must be at least 8 characters long'});
                return;
            } else {
                setPasswordError({error: false, message: ''});
            }

            setRecovering(true);
            changePassword(password.password)
                .then(() => {
                    setPasswordError({error: false, message: ''});
                    setRecovering(false);
                })
                .catch((error) => {
                    setPasswordError({error: true, message: error?.message || 'Could not change the password.'});
                    setRecovering(false);
                });
            return;
        }

        if (buttonState === 'getOTP') {
            if (!email.trim()) {
                setEmailError({error: true, message: 'Email is required'});
                return;
            }
            sendOTP(email)
                .then(() => {
                    setEmailError({error: false, message: ''});
                    setCodeError({error: false, message: ''});
                    setButtonState('verify');
                    setResendCooldown(0);
                })
                .catch((error) => {
                    setEmailError({error: true, message: error.message});
                });
            return;
        }

        if (buttonState === 'verify') {
            const otpValue = Object.values(otp).join('');
            if (otpValue.length < 6) {
                setCodeError({error: true, message: 'Please enter a valid 6-digit OTP'});
                return;
            } else {
                setCodeError({error: false, message: ''});
            }

            setRecovering(true);
            verifyOTP(email, otpValue)
                .then((isValid) => {
                    if (isValid) {
                        setButtonState('reset');
                        setOtp({input1: '', input2: '', input3: '', input4: '', input5: '', input6: ''});
                        setPasswordError({error: false, message: ''});
                    } else {
                        setCodeError({error: true, message: 'Invalid OTP. Please try again.'});
                        setRecovering(false);
                    }
                })
                .catch((error) => {
                    setCodeError({error: true, message: 'An error occurred. Please try again.'});
                    setRecovering(false);
                });
            return;
        }
    };

    return (
        <View style={styles.screen}>
            <View style={{position: "relative", height: 50, marginBottom: 20}}>
                <TopControl 
                    title="Verify Code" 
                    switchTo="signin"
                    setLocalPage={async (target) => {
                        if (buttonState !== 'getOTP') await supabase.auth.signOut();
                        setRecovering(false);
                        setLocalPage(target);
                    }}
                />
            </View>
            <FormScroll>
                <Text style={styles.text}>Enter your email address below and we’ll send you a 6-digit OTP code.</Text>

                <Input_ 
                    value={email} 
                    onChangeText={(value) => setEmail(value)} 
                    label="Email address"
                    error={emailError.error}
                    errorText={emailError.message}
                    icon={<Feather name="mail" size={20} color={colors.icons} />}
                    type="email-address"
                    autoCapitalize="none"
                    readOnly={buttonState !== 'getOTP'}
                    style={buttonState === 'getOTP' ? {marginBottom: spacing.xl} : {marginBottom: 0}}
                />
                {
                    (buttonState === 'verify' || buttonState === 'reset') && (
                        <OTPinput 
                            value={otp} 
                            onChangeText={setOtp} 
                            error={codeError.error ? codeError.message : null}
                        />
                    )
                }
                {
                    buttonState === 'reset' && (
                        <>
                            <Input_ 
                                value={password.password}
                                onChangeText={(value) => setPassword({...password, password: value})}
                                label="New Password"
                                isPassword={true}
                                icon={<Feather name="lock" size={20} color={colors.icons} />}
                                error={passwordError.error}
                                errorText={passwordError.message}
                            />
                            <Input_ 
                                value={password.confirmPassword}
                                onChangeText={(value) => setPassword({...password, confirmPassword: value})}
                                label="Confirm New Password"
                                isPassword={true}
                                icon={<Feather name="lock" size={20} color={colors.icons} />}
                                style={{marginBottom: spacing.xl}}
                                error={passwordError.error}
                                errorText={passwordError.message}
                            />
                        </>
                    )
                }
                <Button_ 
                    title={
                        buttonState === "getOTP" 
                        ? "Send OTP Code"
                        : buttonState === "verify" 
                        ? "Verify OTP"
                        : "Reset Password"
                    } 
                    onPress={handleSubmit} 
                />
                {buttonState === 'verify' && (
                    <Button_ 
                        title={resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                        onPress={handleResendOTP}
                        dispable={resendCooldown > 0}
                        style={{marginTop: spacing.md, backgroundColor: colors.surfaceMuted}}
                    />
                )}
            </FormScroll>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: spacing.lg,
    },
    error: {
        color: colors.error,
        marginBottom: spacing.md,
    },
    text: {
        color: colors.textSecondary,
        fontSize: typography.sizeSm,
        textAlign: 'center',
        marginBottom: spacing.xl,
    },
});