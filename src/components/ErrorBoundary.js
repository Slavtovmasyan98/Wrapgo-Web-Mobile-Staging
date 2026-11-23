import React from 'react';
import { View, Text, StyleSheet, Button, ScrollView } from 'react-native';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { 
      error: null,
      errorInfo: null,
      showStack: false 
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Caught error:', error);
    console.error('[ErrorBoundary] Error Info:', errorInfo);
    
    this.setState({
      error,
      errorInfo,
    });
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <Text style={styles.title}>⚠️ App Error</Text>
            <Text style={styles.errorMessage}>{String(this.state.error)}</Text>
            
            {this.state.showStack && this.state.errorInfo && (
              <View style={styles.stackContainer}>
                <Text style={styles.stackTitle}>Stack Trace:</Text>
                <Text style={styles.stackText}>
                  {this.state.errorInfo.componentStack}
                </Text>
              </View>
            )}
            
            <Button
              title={this.state.showStack ? 'Hide Stack' : 'Show Stack'}
              onPress={() => this.setState({ showStack: !this.state.showStack })}
            />
            
            <Button
              title="Restart App"
              onPress={() => {
                this.setState({ error: null, errorInfo: null });
              }}
              color="#007AFF"
            />
          </ScrollView>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    padding: 20,
  },
  scrollContent: {
    paddingVertical: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ff6b6b',
    marginBottom: 10,
  },
  errorMessage: {
    fontSize: 14,
    color: '#ffffff',
    marginBottom: 15,
    backgroundColor: '#2a2a2a',
    padding: 10,
    borderRadius: 5,
    fontFamily: 'Courier New',
  },
  stackContainer: {
    marginVertical: 15,
    backgroundColor: '#2a2a2a',
    padding: 10,
    borderRadius: 5,
  },
  stackTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ff9800',
    marginBottom: 5,
  },
  stackText: {
    fontSize: 10,
    color: '#ccc',
    fontFamily: 'Courier New',
  },
});
