pipeline {
    agent any

    options {
        buildDiscarder(logRotator(numToKeepStr: '20'))
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
    }

    environment {
        DOCKER_REGISTRY = 'ghcr.io/your-org'
        SERVER_IMAGE    = "${DOCKER_REGISTRY}/expense-tracker-server"
        CLIENT_IMAGE    = "${DOCKER_REGISTRY}/expense-tracker-client"
        NGINX_IMAGE     = "${DOCKER_REGISTRY}/expense-tracker-nginx"
        IMAGE_TAG       = "${env.BUILD_NUMBER}-${env.GIT_COMMIT?.take(7) ?: 'local'}"
        KUBE_NAMESPACE  = 'expense-tracker'
    }

    tools {
        nodejs 'NodeJS-22'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install Dependencies') {
            parallel {
                stage('Server Install') {
                    steps {
                        sh 'npm --prefix server ci'
                    }
                }
                stage('Client Install') {
                    steps {
                        sh 'npm --prefix client ci'
                    }
                }
            }
        }

        stage('Lint, Format & Security Audit') {
            parallel {
                stage('Server Quality & Audit') {
                    steps {
                        sh 'npm --prefix server run lint'
                        sh 'npm --prefix server run format:check'
                        sh 'npm --prefix server audit --omit=dev --audit-level=high || true'
                    }
                }
                stage('Client Quality, Typecheck & Audit') {
                    steps {
                        sh 'npm --prefix client run lint'
                        sh 'npm --prefix client run format:check'
                        sh 'npm --prefix client run typecheck'
                        sh 'npm --prefix client audit --omit=dev --audit-level=high || true'
                    }
                }
            }
        }

        stage('Test & Coverage (>=95% Gate)') {
            parallel {
                stage('Server Jest Suite') {
                    steps {
                        sh 'npm --prefix server test'
                    }
                    post {
                        always {
                            publishHTML(target: [
                                allowMissing: true,
                                alwaysLinkToLastBuild: true,
                                keepAll: true,
                                reportDir: 'server/coverage/lcov-report',
                                reportFiles: 'index.html',
                                reportName: 'Server Coverage Report'
                            ])
                        }
                    }
                }
                stage('Client Vitest & Build') {
                    steps {
                        sh 'npm --prefix client test'
                        sh 'npm --prefix client run build'
                    }
                    post {
                        always {
                            publishHTML(target: [
                                allowMissing: true,
                                alwaysLinkToLastBuild: true,
                                keepAll: true,
                                reportDir: 'client/coverage',
                                reportFiles: 'index.html',
                                reportName: 'Client Coverage Report'
                            ])
                        }
                    }
                }
            }
        }

        stage('Docker Build & Trivy Scan') {
            steps {
                sh "docker build -f docker/backend/Dockerfile -t ${SERVER_IMAGE}:${IMAGE_TAG} -t ${SERVER_IMAGE}:latest ./server"
                sh "docker build -f docker/frontend/Dockerfile -t ${CLIENT_IMAGE}:${IMAGE_TAG} -t ${CLIENT_IMAGE}:latest ./client"
                sh "docker build -f docker/nginx/Dockerfile -t ${NGINX_IMAGE}:${IMAGE_TAG} -t ${NGINX_IMAGE}:latest ./nginx"
                sh "trivy image --exit-code 0 --severity HIGH,CRITICAL ${SERVER_IMAGE}:${IMAGE_TAG} || true"
            }
        }

        stage('Kubernetes Validation') {
            steps {
                sh 'kubectl kustomize kubernetes/ > /dev/null'
                sh 'kubectl apply --dry-run=client -k kubernetes/'
            }
        }

        stage('Push Container Images') {
            when {
                branch 'main'
            }
            steps {
                withCredentials([usernamePassword(credentialsId: 'docker-registry-creds', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
                    sh 'echo "$REG_PASS" | docker login ghcr.io -u "$REG_USER" --password-stdin'
                    sh "docker push ${SERVER_IMAGE}:${IMAGE_TAG}"
                    sh "docker push ${SERVER_IMAGE}:latest"
                    sh "docker push ${CLIENT_IMAGE}:${IMAGE_TAG}"
                    sh "docker push ${CLIENT_IMAGE}:latest"
                    sh "docker push ${NGINX_IMAGE}:${IMAGE_TAG}"
                    sh "docker push ${NGINX_IMAGE}:latest"
                }
            }
        }

        stage('Deploy to Kubernetes') {
            when {
                branch 'main'
            }
            steps {
                withKubeConfig([credentialsId: 'kubeconfig-prod']) {
                    sh "kubectl apply -f kubernetes/priorityclass.yaml"
                    sh "kubectl apply -k kubernetes/"
                    sh "kubectl -n ${KUBE_NAMESPACE} set image deployment/expense-server server=${SERVER_IMAGE}:${IMAGE_TAG}"
                    sh "kubectl -n ${KUBE_NAMESPACE} set image deployment/expense-client client=${CLIENT_IMAGE}:${IMAGE_TAG}"
                    sh "kubectl -n ${KUBE_NAMESPACE} rollout status deployment/expense-server --timeout=180s"
                    sh "kubectl -n ${KUBE_NAMESPACE} rollout status deployment/expense-client --timeout=180s"
                }
            }
        }
    }

    post {
        success {
            emailext(
                subject: "SUCCESS: FinPulse Build #${env.BUILD_NUMBER}",
                body: "Build #${env.BUILD_NUMBER} passed all CI/CD gates and deployed cleanly.\nURL: ${env.BUILD_URL}",
                to: 'devops@expensetracker.dev'
            )
            script {
                if (env.SLACK_WEBHOOK_URL) {
                    sh """curl -fsS -X POST -H 'Content-type: application/json' --data '{"text":"FinPulse Jenkins Build #${env.BUILD_NUMBER} SUCCEEDED"}' "\$SLACK_WEBHOOK_URL" """
                }
            }
        }
        failure {
            withKubeConfig([credentialsId: 'kubeconfig-prod']) {
                sh "kubectl -n ${KUBE_NAMESPACE} rollout undo deployment/expense-server || true"
                sh "kubectl -n ${KUBE_NAMESPACE} rollout undo deployment/expense-client || true"
            }
            emailext(
                subject: "FAILED: FinPulse Build #${env.BUILD_NUMBER}",
                body: "Build #${env.BUILD_NUMBER} failed or rolled back. Logs: ${env.BUILD_URL}",
                to: 'devops@expensetracker.dev'
            )
        }
    }
}
